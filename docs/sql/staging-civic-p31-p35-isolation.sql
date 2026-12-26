-- P31–P35 isolated institutional operations. No live services, real files or production access.
begin;
do $$begin
 if to_regclass('eoh_stage_shared_private.items') is null or to_regclass('eoh_stage_shared_private.roles') is null then raise exception 'shared dependency missing'; end if;
 if exists(select 1 from pg_namespace where nspname='eoh_stage_civic_private') or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_civic_%') then raise exception 'civic collision';end if;
end$$;
create schema eoh_stage_civic_private;
revoke all on schema eoh_stage_civic_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_civic_private to anon,authenticated;
create function eoh_stage_civic_private.valid_scope(c text,g text) returns boolean language sql immutable set search_path='' as $$ select coalesce(case when c in('P32','P33') then g='board' or g~'^cluster-[a-z0-9][a-z0-9-]{0,39}$' when c='P34' then g in('general','partnership','media','academy') else false end,false) $$;
create table eoh_stage_civic_private.assignments(actor uuid not null,channel text not null,scope text not null,role text not null,active boolean not null default true,synthetic_only boolean not null default true check(synthetic_only),primary key(actor,channel,scope),check(eoh_stage_civic_private.valid_scope(channel,scope)),check(case when channel='P34' then role in('sender','agent') else role in('member','reviewer') end));
create table eoh_stage_civic_private.records(id uuid primary key default gen_random_uuid(),owner uuid not null,channel text not null,scope text not null,language text not null check(eoh_stage_shared_private.lang(language)),kind text not null,title text not null check(eoh_stage_shared_private.valid_text(title,120)),body text not null check(eoh_stage_shared_private.valid_text(body,1800)),metadata jsonb not null check(jsonb_typeof(metadata)='object' and octet_length(metadata::text)<=12000),state text not null default 'submitted' check(state in('submitted','approved','returned','rejected','withdrawn','received','closed')),reviewer uuid,review_note text,version integer not null default 1 check(version>0),created_at timestamptz not null default clock_timestamp(),check(eoh_stage_civic_private.valid_scope(channel,scope)),check(reviewer is null or reviewer<>owner));
create table eoh_stage_civic_private.publications(item uuid primary key references eoh_stage_shared_private.items(id),channel text not null check(channel in('P31','P35')),item_version integer not null check(item_version>0),reviewer uuid not null references eoh_stage_shared_private.roles(actor),kind text not null,metadata jsonb not null check(jsonb_typeof(metadata)='object' and octet_length(metadata::text)<=6000),state text not null default 'approved' check(state in('approved','withdrawn')),version integer not null default 1 check(version>0));
create table eoh_stage_civic_private.events(id bigint generated always as identity primary key,actor uuid not null,channel text not null,scope text not null,target uuid not null,op text not null,version integer not null,at timestamptz not null default clock_timestamp());
create table eoh_stage_civic_private.replays(actor uuid not null,request uuid not null,op text not null,payload jsonb not null,receipt jsonb not null,primary key(actor,request));
create index civic_records_scope on eoh_stage_civic_private.records(channel,scope,owner);
create index civic_records_owner on eoh_stage_civic_private.records(owner);
do $$declare t text;begin foreach t in array array['assignments','records','publications','events','replays'] loop execute format('alter table eoh_stage_civic_private.%I enable row level security',t);execute format('revoke all on eoh_stage_civic_private.%I from public,anon,authenticated,service_role',t);execute format('create policy civic_default_deny on eoh_stage_civic_private.%I for all to public using (false) with check (false)',t);end loop;end$$;
create function eoh_stage_civic_private.need(ok boolean) returns void language plpgsql immutable set search_path='' as $$begin if ok is distinct from true then raise exception 'civic denied or invalid' using errcode='42501';end if;end$$;
create function eoh_stage_civic_private.has_role(a uuid,c text,g text,r text) returns boolean language sql stable set search_path='' as $$select exists(select 1 from eoh_stage_civic_private.assignments x where x.actor=a and x.channel=c and x.scope=g and x.role=r and x.active and x.synthetic_only)$$;
create function eoh_stage_civic_private.keys(d jsonb,ks text[]) returns boolean language sql immutable set search_path='' as $$select case when jsonb_typeof(d)='object' then d ?& ks and (select count(*) from jsonb_object_keys(d))=cardinality(ks) else false end$$;
create function eoh_stage_civic_private.textfield(d jsonb,k text,n int) returns boolean language sql immutable set search_path='' as $$select coalesce(jsonb_typeof(d->k)='string' and eoh_stage_shared_private.valid_text(d->>k,n),false)$$;
-- Attachment entries are proposed metadata only, never confirmed objects or download URLs.
create function eoh_stage_civic_private.attachment_meta(a jsonb) returns boolean language plpgsql immutable set search_path='' as $$declare x jsonb;begin
 if jsonb_typeof(a) is distinct from 'array' then return false;end if;
 if jsonb_array_length(a)>3 then return false;end if;
 for x in select * from jsonb_array_elements(a) loop
  if not coalesce(eoh_stage_civic_private.keys(x,array['name','mime','bytes','sha256']) and eoh_stage_civic_private.textfield(x,'name',100) and x->>'name'!~'[/\\]' and x->>'mime' in('application/pdf','text/plain','image/png','image/jpeg','image/webp','text/vtt','video/mp4','audio/mpeg') and jsonb_typeof(x->'bytes')='number' and (x->>'bytes')~'^[1-9][0-9]{0,7}$' and (x->>'bytes')::bigint<=10485760 and x->>'sha256'~'^[0-9a-f]{64}$',false) then return false;end if;
 end loop;return true;
end$$;
create function eoh_stage_civic_private.valid_record(c text,k text,d jsonb) returns boolean language plpgsql stable set search_path='' as $$declare expiry timestamptz;begin
 if not eoh_stage_civic_private.attachment_meta(d->'attachments') then return false;end if;
 if c='P32' then return coalesce(k in('agenda','minutes','decision-draft','report') and eoh_stage_civic_private.keys(d,array['attachments']),false);
 elsif c='P33' then
  if not coalesce(k in('agenda','presentation','transcript-draft','caption-draft','recording-plan') and eoh_stage_civic_private.keys(d,array['attachments','consent','expires_at']) and jsonb_typeof(d->'consent')='boolean' and (d->>'expires_at')~'^20[0-9]{2}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$',false) then return false;end if;
  expiry:=(d->>'expires_at')::timestamptz;
  return expiry>now() and expiry<=now()+interval '90 days' and (k in('agenda','presentation') or d->'consent'='true'::jsonb);
 elsif c='P34' then return coalesce(k='message' and eoh_stage_civic_private.keys(d,array['attachments']),false);
 end if;return false;
end$$;
create function eoh_stage_civic_private.valid_pub(c text,k text,d jsonb) returns boolean language sql stable set search_path='' as $$
 select coalesce(case when c='P31' then k in('partner','sponsor') and eoh_stage_civic_private.keys(d,array['consent','proof']) and d->'consent'='true'::jsonb and eoh_stage_civic_private.textfield(d,'proof',300)
 when c='P35' then k in('notice','resource') and eoh_stage_civic_private.keys(d,array['consent','proof','link']) and d->'consent'='true'::jsonb and eoh_stage_civic_private.textfield(d,'proof',300) and (case when k='notice' then d->'link'='null'::jsonb else jsonb_typeof(d->'link')='string' and length(d->>'link')<=300 and (d->>'link')~'^https://[a-zA-Z0-9][a-zA-Z0-9.-]*[.][a-zA-Z]{2,}(/[a-zA-Z0-9._~/%-]*)?$' end) else false end,false)
$$;
create function eoh_stage_civic_private.source_ok(i eoh_stage_shared_private.items) returns boolean language sql stable set search_path='' as $$
 select coalesce(i.channel in('P31','P35') and i.state='approved' and i.submitted is not null and i.published is null and i.rights and eoh_stage_shared_private.scoped(i.owner,'editor',i.channel) and eoh_stage_shared_private.valid_assets(i.owner,i.channel,i.assets) and exists(select 1 from eoh_stage_shared_private.categories c where c.id=i.category and c.active),false)
$$;
create function eoh_stage_civic_private.can_read(r eoh_stage_civic_private.records,a uuid) returns boolean language sql stable set search_path='' as $$
 select coalesce((case when r.channel='P33' then (r.metadata->>'expires_at')::timestamptz>now() else true end) and
 (case when r.channel='P34' then (a=r.owner and eoh_stage_civic_private.has_role(a,r.channel,r.scope,'sender')) or eoh_stage_civic_private.has_role(a,r.channel,r.scope,'agent')
 else (a=r.owner and eoh_stage_civic_private.has_role(a,r.channel,r.scope,'member')) or eoh_stage_civic_private.has_role(a,r.channel,r.scope,'reviewer') or (r.state='approved' and eoh_stage_civic_private.has_role(a,r.channel,r.scope,'member')) end),false)
$$;
create function eoh_stage_civic_private.snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$declare me uuid:=auth.uid();begin
 perform eoh_stage_civic_private.need(me is not null and (exists(select 1 from eoh_stage_civic_private.assignments a where a.actor=me and a.active and a.synthetic_only) or eoh_stage_shared_private.scoped(me,'publisher','P31') or eoh_stage_shared_private.scoped(me,'publisher','P35')));
 return jsonb_build_object('actor',me,'synthetic',true,'delivery_enabled',false,
 'assignments',coalesce((select jsonb_agg(jsonb_build_object('channel',a.channel,'scope',a.scope,'role',a.role) order by a.channel,a.scope) from eoh_stage_civic_private.assignments a where a.actor=me and a.active and a.synthetic_only),'[]'),
 'public_channels',coalesce((select jsonb_agg(c) from unnest(array['P31','P35'])c where eoh_stage_shared_private.scoped(me,'publisher',c)),'[]'),
 'pool',coalesce((select jsonb_agg(jsonb_build_object('item',i.id,'channel',i.channel,'item_version',i.version,'title',i.title,'language',i.language) order by i.id) from eoh_stage_shared_private.items i where eoh_stage_shared_private.scoped(me,'publisher',i.channel) and eoh_stage_civic_private.source_ok(i)),'[]'),
 'publications',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('eligible',p.state='approved' and p.item_version=i.version and eoh_stage_civic_private.source_ok(i) and eoh_stage_shared_private.scoped(p.reviewer,'publisher',p.channel)) order by p.item) from eoh_stage_civic_private.publications p join eoh_stage_shared_private.items i on i.id=p.item where eoh_stage_shared_private.scoped(me,'publisher',p.channel)),'[]'),
 'records',coalesce((select jsonb_agg((to_jsonb(r)-'owner'-'reviewer')||jsonb_build_object('mine',r.owner=me,'attachment_ready',false) order by r.created_at,r.id) from eoh_stage_civic_private.records r where eoh_stage_civic_private.can_read(r,me)),'[]'));
end$$;
create function eoh_stage_civic_private.change(op text,req uuid,d jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();c text:=d->>'channel';g text:=d->>'scope';r eoh_stage_civic_private.records;p eoh_stage_civic_private.publications;i eoh_stage_shared_private.items;prev eoh_stage_civic_private.replays;target uuid;v int;st text;receipt jsonb;kind text:=d->>'kind';
begin
 perform eoh_stage_civic_private.need(me is not null and req is not null and jsonb_typeof(d)='object' and octet_length(d::text)<=18000 and ((c in('P31','P35') and eoh_stage_shared_private.scoped(me,'publisher',c)) or (eoh_stage_civic_private.valid_scope(c,g) and exists(select 1 from eoh_stage_civic_private.assignments a where a.actor=me and a.channel=c and a.scope=g and a.active and a.synthetic_only))));
 perform pg_advisory_xact_lock(2026122036);perform pg_advisory_xact_lock(2026122131);
 select * into prev from eoh_stage_civic_private.replays x where x.actor=me and x.request=req;
 if found then perform eoh_stage_civic_private.need(prev.op=op and prev.payload=d);return prev.receipt;end if;
 if op='publication.save' then
  perform eoh_stage_civic_private.need(c in('P31','P35') and eoh_stage_civic_private.keys(d,array['channel','item','item_version','expected','kind','metadata']) and eoh_stage_civic_private.valid_pub(c,kind,d->'metadata'));
  select * into i from eoh_stage_shared_private.items where id=(d->>'item')::uuid;
  perform eoh_stage_civic_private.need(i.id is not null and i.channel=c and i.owner<>me and i.version=(d->>'item_version')::int and eoh_stage_civic_private.source_ok(i));
  select * into p from eoh_stage_civic_private.publications where item=i.id;
  perform eoh_stage_civic_private.need(coalesce(p.version,0)=(d->>'expected')::int);
  insert into eoh_stage_civic_private.publications(item,channel,item_version,reviewer,kind,metadata,state,version) values(i.id,c,i.version,me,kind,d->'metadata','approved',coalesce(p.version,0)+1) on conflict(item) do update set item_version=excluded.item_version,reviewer=excluded.reviewer,kind=excluded.kind,metadata=excluded.metadata,state=excluded.state,version=excluded.version returning * into p;
  target:=p.item;v:=p.version;st:=p.state;g:='public';
 elsif op='publication.withdraw' then
  perform eoh_stage_civic_private.need(c in('P31','P35') and eoh_stage_civic_private.keys(d,array['channel','item','expected']));select * into p from eoh_stage_civic_private.publications where item=(d->>'item')::uuid;
  perform eoh_stage_civic_private.need(p.item is not null and p.channel=c and p.state='approved' and p.version=(d->>'expected')::int);
  update eoh_stage_civic_private.publications set state='withdrawn',version=version+1 where item=p.item returning * into p;target:=p.item;v:=p.version;st:=p.state;g:='public';
 elsif op='record.submit' then
  perform eoh_stage_civic_private.need(eoh_stage_civic_private.keys(d,array['channel','scope','kind','language','title','body','metadata']) and eoh_stage_civic_private.has_role(me,c,g,case when c='P34' then 'sender' else 'member' end) and eoh_stage_shared_private.lang(d->>'language') and eoh_stage_civic_private.textfield(d,'title',120) and eoh_stage_civic_private.textfield(d,'body',1800) and eoh_stage_civic_private.valid_record(c,kind,d->'metadata'));
  -- Fixed low-volume synthetic inbox bound, no anonymous input or real email delivery.
  perform eoh_stage_civic_private.need(c<>'P34' or (select count(*) from eoh_stage_civic_private.records z where z.channel='P34' and z.owner=me and z.created_at>now()-interval '1 hour')<5);
  insert into eoh_stage_civic_private.records(owner,channel,scope,kind,language,title,body,metadata) values(me,c,g,kind,d->>'language',d->>'title',d->>'body',d->'metadata') returning * into r;target:=r.id;v:=r.version;st:=r.state;
 elsif op='record.revise' then
  perform eoh_stage_civic_private.need(c in('P32','P33') and eoh_stage_civic_private.keys(d,array['channel','scope','id','expected','kind','language','title','body','metadata']));
  select * into r from eoh_stage_civic_private.records where id=(d->>'id')::uuid;
  perform eoh_stage_civic_private.need(r.id is not null and r.channel=c and r.scope=g and r.owner=me and r.version=(d->>'expected')::int and r.state='returned' and eoh_stage_civic_private.has_role(me,c,g,'member') and eoh_stage_shared_private.lang(d->>'language') and eoh_stage_civic_private.textfield(d,'title',120) and eoh_stage_civic_private.textfield(d,'body',1800) and eoh_stage_civic_private.valid_record(c,kind,d->'metadata'));
  update eoh_stage_civic_private.records set kind=d->>'kind',language=d->>'language',title=d->>'title',body=d->>'body',metadata=d->'metadata',reviewer=null,review_note=null,state='submitted',version=version+1 where id=r.id returning * into r;target:=r.id;v:=r.version;st:=r.state;
 elsif op='record.review' then
  perform eoh_stage_civic_private.need(eoh_stage_civic_private.keys(d,array['channel','scope','id','expected','action','note']) and eoh_stage_civic_private.textfield(d,'note',300));
  select * into r from eoh_stage_civic_private.records where id=(d->>'id')::uuid;
  perform eoh_stage_civic_private.need(r.id is not null and r.channel=c and r.scope=g and r.owner<>me and r.version=(d->>'expected')::int and eoh_stage_civic_private.has_role(me,c,g,case when c='P34' then 'agent' else 'reviewer' end) and eoh_stage_civic_private.has_role(r.owner,c,g,case when c='P34' then 'sender' else 'member' end));
  st:=d->>'action';perform eoh_stage_civic_private.need(case when c='P34' then (r.state='submitted' and st='received') or (r.state='received' and st='closed') else (r.state='submitted' and st in('approved','returned','rejected') and eoh_stage_civic_private.valid_record(c,r.kind,r.metadata)) or (r.state='approved' and st='withdrawn') end);
  update eoh_stage_civic_private.records set state=st,reviewer=me,review_note=d->>'note',version=version+1 where id=r.id returning * into r;target:=r.id;v:=r.version;st:=r.state;
 else raise exception 'unsupported; external services disabled' using errcode='42501';end if;
 receipt:=jsonb_build_object('channel',c,'target',target,'version',v,'state',st,'synthetic',true,'delivery_enabled',false);
 insert into eoh_stage_civic_private.events(actor,channel,scope,target,op,version) values(me,c,g,target,op,v);
 insert into eoh_stage_civic_private.replays values(me,req,op,d,receipt);return receipt;
end$$;
create function eoh_stage_civic_private.read_public(c text,l text) returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',i.id,'title',i.submitted->>'title','language',l,'body',i.submitted->>'body','kind',p.kind,'link',case when c='P35' then p.metadata->>'link' end,'version',p.version,'synthetic',true,'delivery_enabled',false) order by i.id),'[]')
 from eoh_stage_civic_private.publications p join eoh_stage_shared_private.items i on i.id=p.item where c in('P31','P35') and eoh_stage_shared_private.lang(l) and p.channel=c and i.submitted->>'language'=l and p.state='approved' and p.item_version=i.version and eoh_stage_civic_private.source_ok(i) and eoh_stage_shared_private.scoped(p.reviewer,'publisher',c) and eoh_stage_civic_private.valid_pub(c,p.kind,p.metadata)
$$;
create function public.eoh_stage_civic_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_civic_private.snapshot()$$;
create function public.eoh_stage_civic_change(p_op text,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_civic_private.change(p_op,p_request,p_data)$$;
create function public.eoh_stage_civic_read(p_channel text,p_language text) returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_civic_private.read_public(p_channel,p_language)$$;
revoke execute on all functions in schema eoh_stage_civic_private from public,anon,authenticated,service_role;
revoke all on function public.eoh_stage_civic_snapshot(),public.eoh_stage_civic_change(text,uuid,jsonb),public.eoh_stage_civic_read(text,text) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_civic_private.snapshot(),eoh_stage_civic_private.change(text,uuid,jsonb),public.eoh_stage_civic_snapshot(),public.eoh_stage_civic_change(text,uuid,jsonb) to authenticated;
grant execute on function eoh_stage_civic_private.read_public(text,text),public.eoh_stage_civic_read(text,text) to anon,authenticated;
commit;

