-- P16–P20: isolated synthetic editorial bridge and planning only. Does not operate any stream.
begin;
do $$begin
 if to_regclass('eoh_stage_shared_private.items') is null or to_regclass('eoh_stage_shared_private.roles') is null then raise exception 'shared dependency missing'; end if;
 if exists(select 1 from pg_namespace where nspname='eoh_stage_broadcast_private') or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_broadcast_%') then raise exception 'broadcast collision';end if;
end$$;
create schema eoh_stage_broadcast_private;
revoke all on schema eoh_stage_broadcast_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_broadcast_private to authenticated,anon;
create table eoh_stage_broadcast_private.entries(
 id uuid primary key references eoh_stage_shared_private.items(id),channel text not null check(channel in('P16','P17','P19')),item_version integer not null check(item_version>0),
 kind text not null check(kind in('news','article','interview','press','kit','video','episode','documentary','music','poetry','radio_program','institutional','department','sponsor')),
 source_note text not null check(eoh_stage_shared_private.valid_text(source_note,300)),rights_basis text not null check(rights_basis in('owned-by-echoes','licensed','creator-permission','public-domain','open-license','other-documented-basis')),
 territory text not null check(territory in('worldwide','restricted')),attribution text not null check(eoh_stage_shared_private.valid_text(attribution,200)),uses text[] not null check(cardinality(uses) between 1 and 4 and uses <@ array['editorial','scheduled-broadcast','on-demand','promotional-excerpt']::text[]),
 until_date date not null,rating text not null check(rating in('general','guidance','restricted')),duration_seconds integer not null check(duration_seconds between 0 and 86400),sponsor_approved boolean not null default false,
 reviewed_by uuid not null references eoh_stage_shared_private.roles(actor),version integer not null default 1 check(version>0));
create table eoh_stage_broadcast_private.plans(channel text primary key check(channel in('P17','P19')),slots jsonb not null default '[]' check(jsonb_typeof(slots)='array' and jsonb_array_length(slots)<=256),rotation jsonb not null default '[]' check(jsonb_typeof(rotation)='array' and jsonb_array_length(rotation)<=100),version integer not null default 0 check(version>=0));
create table eoh_stage_broadcast_private.events(id bigint generated always as identity primary key,actor uuid not null references eoh_stage_shared_private.roles(actor),channel text not null,target uuid,op text not null,version integer not null,at timestamptz not null default clock_timestamp());
create table eoh_stage_broadcast_private.replays(actor uuid not null references eoh_stage_shared_private.roles(actor),request uuid not null,op text not null,payload jsonb not null,receipt jsonb not null,primary key(actor,request));
do $$declare t text;begin foreach t in array array['entries','plans','events','replays'] loop
 execute format('alter table eoh_stage_broadcast_private.%I enable row level security',t);execute format('revoke all on eoh_stage_broadcast_private.%I from public,anon,authenticated,service_role',t);execute format('create policy broadcast_default_deny on eoh_stage_broadcast_private.%I for all to public using (false) with check (false)',t);end loop;end$$;
create function eoh_stage_broadcast_private.need(ok boolean) returns void language plpgsql immutable set search_path='' as $$begin if ok is distinct from true then raise exception 'broadcast denied or invalid' using errcode='42501';end if;end$$;
create function eoh_stage_broadcast_private.allowed(ch text) returns boolean language sql stable set search_path='' as $$select ch in('P16','P17','P19') and eoh_stage_shared_private.scoped(auth.uid(),'publisher',ch)$$;
create function eoh_stage_broadcast_private.current_entry(id uuid,ch text) returns jsonb language sql stable set search_path='' as $$
 select to_jsonb(e)||jsonb_build_object('title',case when ch='P16' then i.published->>'title' else i.submitted->>'title' end,'language',i.language,'category',i.category,'file_metadata_confirmed',exists(select 1 from eoh_stage_shared_private.media m where m.id=any(i.assets) and m.mime=case when ch='P17' then 'video/mp4' else 'audio/mpeg' end and m.state='confirmed' and eoh_stage_shared_private.present(m)), 'technical_verified',false,'delivery_enabled',false)
 from eoh_stage_broadcast_private.entries e join eoh_stage_shared_private.items i on i.id=e.id
 where e.id=$1 and e.channel=ch and i.channel=ch and i.version=e.item_version and i.rights and e.until_date>=((now() at time zone 'UTC')::date) and eoh_stage_shared_private.scoped(i.owner,'editor',ch) and eoh_stage_shared_private.scoped(e.reviewed_by,'publisher',ch) and (case when ch='P16' then i.state='published' and i.published is not null else i.state='ready' and i.submitted is not null end)
$$;
create function eoh_stage_broadcast_private.plannable(id uuid,ch text) returns jsonb language sql stable set search_path='' as $$select x from (select eoh_stage_broadcast_private.current_entry(id,ch) x) q where x->>'territory'='worldwide' and x->>'rating'<>'restricted' and (x->'uses')?'scheduled-broadcast' and (x->>'duration_seconds')::int>0 and (x->>'file_metadata_confirmed')::boolean$$;
-- Protected recurring Poetry Hour uses Europe/Istanbul local display; canonical instants remain UTC. 09:00–10:00 and 21:00–22:00 is a TEST planning assumption, not a change to the locked Radio policy.
create function eoh_stage_broadcast_private.poetry_ok(kind text,a timestamptz,b timestamptz) returns boolean language sql stable set search_path='' as $$
 with dates as (select generate_series((a at time zone 'Europe/Istanbul')::date,(b at time zone 'Europe/Istanbul')::date,interval '1 day')::date d), windows as (select (d+v.t) at time zone 'Europe/Istanbul' s,(d+v.t+interval '1 hour') at time zone 'Europe/Istanbul' e from dates cross join (values(time '09:00'),(time '21:00'))v(t))
 select case when kind='poetry' then exists(select 1 from windows where a>=s and b<=e) else not exists(select 1 from windows where a<e and s<b) end
$$;
create function eoh_stage_broadcast_private.clean_plan(ch text,sl jsonb,rot jsonb) returns jsonb language plpgsql stable set search_path='' as $$
declare v jsonb;e jsonb;a timestamptz;b timestamptz;dur integer;arr jsonb:='[]';ro jsonb:='[]'; old jsonb; st uuid; totals record;
begin
 perform eoh_stage_broadcast_private.need(ch in('P17','P19') and jsonb_typeof(sl)='array' and jsonb_array_length(sl)<=256 and jsonb_typeof(rot)='array' and jsonb_array_length(rot)<=100);
 for v in select value from jsonb_array_elements(sl) loop
  perform eoh_stage_broadcast_private.need(jsonb_typeof(v)='object' and (select count(*) from jsonb_object_keys(v))=2 and v?'entry' and v?'start' and jsonb_typeof(v->'start')='string' and (v->>'start')~'^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$');
  st:=(v->>'entry')::uuid;e:=eoh_stage_broadcast_private.plannable(st,ch);perform eoh_stage_broadcast_private.need(e is not null);
  a:=(v->>'start')::timestamptz;dur:=(e->>'duration_seconds')::int;b:=a+make_interval(secs=>dur);
  perform eoh_stage_broadcast_private.need(a>=((now() at time zone 'UTC')::date::timestamp at time zone 'UTC') and b<=now()+interval '366 days' and (b at time zone 'UTC')::date<=(e->>'until_date')::date);
  if ch='P19' then perform eoh_stage_broadcast_private.need(eoh_stage_broadcast_private.poetry_ok(e->>'kind',a,b));end if;
  if e->>'kind' in('institutional','department','sponsor') then
   perform eoh_stage_broadcast_private.need(ch='P17' and (e->'uses')?'promotional-excerpt' and (e->>'kind'<>'sponsor' or (e->>'sponsor_approved')::boolean) and date_trunc('hour',a)=date_trunc('hour',b-interval '1 second'));
  end if;
  for old in select value from jsonb_array_elements(arr) loop perform eoh_stage_broadcast_private.need(not(a<(old->>'end')::timestamptz and (old->>'start')::timestamptz<b));end loop;
  arr:=arr||jsonb_build_array(jsonb_build_object('entry',st,'start',a,'end',b,'kind',e->>'kind','duration',dur,'version',(e->>'version')::int));
 end loop;
 -- Conservative use of the existing TV promotion budget: no redistribution or extra sponsor time.
 for totals in select date_trunc('hour',(x->>'start')::timestamptz) as h,sum((x->>'duration')::int) total, sum((x->>'duration')::int) filter(where x->>'kind'='institutional') inst,sum((x->>'duration')::int) filter(where x->>'kind'='department') dept,sum((x->>'duration')::int) filter(where x->>'kind'='sponsor') sponsor from jsonb_array_elements(arr)x where x->>'kind' in('institutional','department','sponsor') group by 1 loop
  perform eoh_stage_broadcast_private.need(totals.total<=180 and coalesce(totals.inst,0)<=90 and coalesce(totals.dept,0)<=54 and coalesce(totals.sponsor,0)<=36);
 end loop;
 for v in select value from jsonb_array_elements(rot) loop
  perform eoh_stage_broadcast_private.need(jsonb_typeof(v)='string' and not exists(select 1 from jsonb_array_elements(ro)y where y->>'entry'=v#>>'{}'));
  e:=eoh_stage_broadcast_private.plannable((v#>>'{}')::uuid,ch);perform eoh_stage_broadcast_private.need(e is not null and e->>'kind' not in('institutional','department','sponsor','poetry'));
  ro:=ro||jsonb_build_array(jsonb_build_object('entry',v#>>'{}','version',(e->>'version')::int));
 end loop;
 return jsonb_build_object('slots',coalesce((select jsonb_agg(x order by (x->>'start')::timestamptz) from jsonb_array_elements(arr)x),'[]'),'rotation',ro);
end$$;
create function eoh_stage_broadcast_private.snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare channels text[];begin
 select array_agg(c) into channels from unnest(array['P16','P17','P19'])c where eoh_stage_broadcast_private.allowed(c);
 perform eoh_stage_broadcast_private.need(auth.uid() is not null and cardinality(channels)>0);
 return jsonb_build_object('actor',auth.uid(),'channels',to_jsonb(channels),'synthetic',true,'live_enabled',false,
 'pool',coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'channel',i.channel,'item_version',i.version,'title',i.title,'language',i.language) order by i.id) from eoh_stage_shared_private.items i where i.channel=any(channels) and i.rights and eoh_stage_shared_private.scoped(i.owner,'editor',i.channel) and ((i.channel='P16' and i.state='published' and i.published is not null) or(i.channel in('P17','P19') and i.state='ready' and i.submitted is not null))),'[]'),
 'entries',coalesce((select jsonb_agg(jsonb_build_object('record',to_jsonb(e),'current',eoh_stage_broadcast_private.current_entry(e.id,e.channel)) order by e.id) from eoh_stage_broadcast_private.entries e where e.channel=any(channels)),'[]'),
 'plans',coalesce((select jsonb_agg(jsonb_build_object('channel',p.channel,'version',p.version,'slots',coalesce((select jsonb_agg(x order by (x->>'start')::timestamptz) from jsonb_array_elements(p.slots)x where (eoh_stage_broadcast_private.plannable((x->>'entry')::uuid,p.channel)->>'version')::int=(x->>'version')::int and (x->>'end')::timestamptz>now()),'[]'),'rotation',coalesce((select jsonb_agg(x order by n) from jsonb_array_elements(p.rotation) with ordinality r(x,n) where (eoh_stage_broadcast_private.plannable((x->>'entry')::uuid,p.channel)->>'version')::int=(x->>'version')::int),'[]')) order by p.channel) from eoh_stage_broadcast_private.plans p where p.channel=any(channels)),'[]'));
end$$;
create function eoh_stage_broadcast_private.change(op text,request_id uuid,d jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();ch text:=d->>'channel';i eoh_stage_shared_private.items;prev eoh_stage_broadcast_private.entries;e eoh_stage_broadcast_private.entries;p eoh_stage_broadcast_private.plans;rr eoh_stage_broadcast_private.replays;result jsonb;x jsonb;v int;target uuid;uses text[];k text;
begin
 perform eoh_stage_broadcast_private.need(me is not null and request_id is not null and eoh_stage_broadcast_private.allowed(ch) and jsonb_typeof(d)='object' and octet_length(d::text)<=100000);
 -- Serialize with the shared CMS as well as this package to prevent concurrent withdraw/plan races.
 perform pg_advisory_xact_lock(2026122036);perform pg_advisory_xact_lock(2026122116);
 select * into rr from eoh_stage_broadcast_private.replays where actor=me and request=request_id;
 if found then perform eoh_stage_broadcast_private.need(rr.op=op and rr.payload=d);return rr.receipt;end if;
 if op='entry.save' then
  perform eoh_stage_broadcast_private.need((select count(*) from jsonb_object_keys(d))=14 and d ?& array['channel','id','item_version','expected','kind','source_note','rights_basis','territory','attribution','uses','until_date','rating','duration_seconds','sponsor_approved']);
  target:=(d->>'id')::uuid;select * into i from eoh_stage_shared_private.items where id=target;
  perform eoh_stage_broadcast_private.need(i.id is not null and i.channel=ch and i.owner<>me and i.rights and i.version=(d->>'item_version')::int and eoh_stage_shared_private.scoped(i.owner,'editor',ch) and (case when ch='P16' then i.state='published' and i.published is not null else i.state='ready' and i.submitted is not null end));
  select * into prev from eoh_stage_broadcast_private.entries where id=target;perform eoh_stage_broadcast_private.need(coalesce(prev.version,0)=(d->>'expected')::int);
  k:=d->>'kind';uses:=array(select jsonb_array_elements_text(d->'uses'));
  perform eoh_stage_broadcast_private.need(cardinality(uses)=(select count(distinct z) from unnest(uses)z) and jsonb_typeof(d->'sponsor_approved')='boolean' and (d->>'until_date')::date>=(now() at time zone 'UTC')::date and (case when ch='P16' then k in('news','article','interview','press','kit') and uses=array['editorial'] and (d->>'duration_seconds')::int=0 when ch='P17' then k in('video','episode','documentary','music','institutional','department','sponsor') and not 'editorial'=any(uses) and (d->>'duration_seconds')::int>0 else k in('music','poetry','radio_program','interview') and not 'editorial'=any(uses) and (d->>'duration_seconds')::int>0 end) and ((k='sponsor') or not (d->>'sponsor_approved')::boolean));
  insert into eoh_stage_broadcast_private.entries(id,channel,item_version,kind,source_note,rights_basis,territory,attribution,uses,until_date,rating,duration_seconds,sponsor_approved,reviewed_by,version)
  values(target,ch,i.version,k,d->>'source_note',d->>'rights_basis',d->>'territory',d->>'attribution',uses,(d->>'until_date')::date,d->>'rating',(d->>'duration_seconds')::int,(d->>'sponsor_approved')::boolean,me,coalesce(prev.version,0)+1)
  on conflict(id) do update set item_version=excluded.item_version,kind=excluded.kind,source_note=excluded.source_note,rights_basis=excluded.rights_basis,territory=excluded.territory,attribution=excluded.attribution,uses=excluded.uses,until_date=excluded.until_date,rating=excluded.rating,duration_seconds=excluded.duration_seconds,sponsor_approved=excluded.sponsor_approved,reviewed_by=excluded.reviewed_by,version=excluded.version returning * into e;
  v:=e.version;
 elsif op='plan.save' then
  perform eoh_stage_broadcast_private.need(ch in('P17','P19') and (select count(*) from jsonb_object_keys(d))=4 and d ?& array['channel','expected','slots','rotation']);
  select * into p from eoh_stage_broadcast_private.plans where channel=ch;perform eoh_stage_broadcast_private.need(coalesce(p.version,0)=(d->>'expected')::int);
  x:=eoh_stage_broadcast_private.clean_plan(ch,d->'slots',d->'rotation');v:=coalesce(p.version,0)+1;
  insert into eoh_stage_broadcast_private.plans values(ch,x->'slots',x->'rotation',v) on conflict(channel) do update set slots=excluded.slots,rotation=excluded.rotation,version=excluded.version;
 else raise exception 'broadcast unsupported; actual live control disabled' using errcode='42501';end if;
 result:=jsonb_build_object('channel',ch,'id',target,'version',v,'synthetic',true,'live_enabled',false);
 insert into eoh_stage_broadcast_private.events(actor,channel,target,op,version) values(me,ch,target,op,v);
 insert into eoh_stage_broadcast_private.replays values(me,request_id,op,d,result);return result;
end$$;
-- Only explicitly reviewed, currently published, globally cleared general Media records.
create function eoh_stage_broadcast_private.read_media(lang text) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'version',i.version,'title',i.published->>'title','body',i.published->>'body','language',i.published->>'language','kind',e.kind,'attribution',e.attribution,'synthetic',true) order by i.id),'[]') from eoh_stage_broadcast_private.entries e join eoh_stage_shared_private.items i on i.id=e.id where e.channel='P16' and e.territory='worldwide' and e.rating='general' and 'editorial'=any(e.uses) and i.published->>'language'=lang and eoh_stage_shared_private.lang(lang) and eoh_stage_broadcast_private.current_entry(e.id,'P16') is not null
$$;
create function public.eoh_stage_broadcast_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_broadcast_private.snapshot()$$;
create function public.eoh_stage_broadcast_change(p_op text,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_broadcast_private.change(p_op,p_request,p_data)$$;
create function public.eoh_stage_broadcast_media(p_language text) returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_broadcast_private.read_media(p_language)$$;
revoke execute on all functions in schema eoh_stage_broadcast_private from public,anon,authenticated,service_role;
revoke all on function public.eoh_stage_broadcast_snapshot(),public.eoh_stage_broadcast_change(text,uuid,jsonb),public.eoh_stage_broadcast_media(text) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_broadcast_private.snapshot(),eoh_stage_broadcast_private.change(text,uuid,jsonb),public.eoh_stage_broadcast_snapshot(),public.eoh_stage_broadcast_change(text,uuid,jsonb) to authenticated;
grant execute on function eoh_stage_broadcast_private.read_media(text),public.eoh_stage_broadcast_media(text) to anon,authenticated;
commit;
