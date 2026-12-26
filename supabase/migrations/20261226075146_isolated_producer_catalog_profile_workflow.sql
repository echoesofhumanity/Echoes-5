-- Echoes RESPONSE STAGING ONLY. Additive; no seed, role grants, live adapter or economic ledger changes.
begin;
create schema eoh_stage_producer_private;
revoke all on schema eoh_stage_producer_private from public,anon,authenticated;
grant usage on schema eoh_stage_producer_private to authenticated;
create table eoh_stage_producer_private.records(
 id uuid primary key, owner uuid not null references auth.users(id), section text not null check(section in ('profile','market','collection')),
 state text not null check(state in ('draft','submitted','returned','approved','placed','archived')), version integer not null check(version>0),
 data jsonb not null, approved_data jsonb, approved_version integer, note text not null default '', created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check((approved_data is null)=(approved_version is null)), check(approved_version is null or approved_version<=version),
 check(section!='profile' or state!='placed')
);
create unique index producer_one_profile on eoh_stage_producer_private.records(owner) where section='profile';
create index producer_owner on eoh_stage_producer_private.records(owner,section);
create index producer_review on eoh_stage_producer_private.records(section,state,updated_at);
create table eoh_stage_producer_private.events(
 request_id uuid primary key, actor uuid not null, record_id uuid not null references eoh_stage_producer_private.records(id), action text not null,
 fingerprint text not null, result jsonb not null, at timestamptz not null default now()
);
create index producer_events_record on eoh_stage_producer_private.events(record_id,at);
create table eoh_stage_producer_private.approved_revisions(record_id uuid not null references eoh_stage_producer_private.records(id),version integer not null,data jsonb not null,primary key(record_id,version));
alter table eoh_stage_producer_private.approved_revisions enable row level security;
alter table eoh_stage_producer_private.records enable row level security;
alter table eoh_stage_producer_private.events enable row level security;
revoke all on all tables in schema eoh_stage_producer_private from public,anon,authenticated;
create function eoh_stage_producer_private.author() returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')<>'true' and eoh_stage_section_private.editor_allowed('creator','author'),false)
$$;
create function eoh_stage_producer_private.reviewer(s text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')<>'true' and (case when s='profile' then eoh_stage_section_private.editor_allowed('creator','reviewer') when s in ('market','collection') then eoh_stage_section_private.manager_section()=s else false end),false)
$$;
create function eoh_stage_producer_private.allowed(r eoh_stage_producer_private.records) returns boolean language sql stable security definer set search_path='' as $$
 select (r.owner=auth.uid() and eoh_stage_producer_private.author()) or (r.owner<>auth.uid() and eoh_stage_producer_private.reviewer(r.section) and r.state in ('submitted','approved','placed','archived'))
$$;
create function eoh_stage_producer_private.valid_png(v text) returns boolean language plpgsql immutable set search_path='' as $$
declare raw bytea; w bigint; h bigint;
begin
 if v is null or length(v)>65536 or length(v)<80 or v!~'^[A-Za-z0-9+/]+={0,2}$' then return false;end if;
 raw:=decode(v,'base64');
 if length(raw)<57 or substring(raw from 1 for 16)<>decode('89504e470d0a1a0a0000000d49484452','hex') or substring(raw from length(raw)-11 for 12)<>decode('0000000049454e44ae426082','hex') then return false;end if;
 w:=get_byte(raw,16)::bigint*16777216+get_byte(raw,17)*65536+get_byte(raw,18)*256+get_byte(raw,19);
 h:=get_byte(raw,20)::bigint*16777216+get_byte(raw,21)*65536+get_byte(raw,22)*256+get_byte(raw,23);
 return w between 1 and 640 and h between 1 and 640;
exception when others then return false;
end $$;
create function eoh_stage_producer_private.validate(s text,d jsonb,u uuid,strict_submit boolean) returns void language plpgsql stable security definer set search_path='' as $$
declare g jsonb; v jsonb; labels text[]:='{}'; n text; master uuid;
begin
 if d is null or jsonb_typeof(d)<>'object' or length(d::text)>420000 or not(d ?& array['title','description','language','gallery','rights']) or
 jsonb_typeof(d->'title') is distinct from 'string' or length(btrim(d->>'title')) not between 1 and 160 or
 jsonb_typeof(d->'description') is distinct from 'string' or length(d->>'description')>3000 or
 coalesce(d->>'language','') not in ('tr','en','de','fr','es','ru','pt','zh','ar') or d->'rights' is distinct from 'true'::jsonb or
 jsonb_typeof(d->'gallery') is distinct from 'array' then raise exception 'invalid producer data' using errcode='22023';end if;
 if jsonb_array_length(d->'gallery')>(case when s='profile' then 1 else 6 end) or (strict_submit and jsonb_array_length(d->'gallery')=0) then raise exception 'gallery required or limit' using errcode='22023';end if;
 for g in select value from jsonb_array_elements(d->'gallery') loop
  if jsonb_typeof(g)<>'string' or not eoh_stage_producer_private.valid_png(g#>>'{}') then raise exception 'invalid PNG' using errcode='22023';end if;
 end loop;
 if s='profile' then
  if d - array['title','description','language','gallery','rights','country'] <> '{}'::jsonb or coalesce(d->>'country','') not in ('TR','US','CA','ZA','MA','IE','GB') then raise exception 'invalid profile' using errcode='22023';end if;
 else
  if d - array['title','description','language','gallery','rights','variants','master'] <> '{}'::jsonb or jsonb_typeof(d->'variants') is distinct from 'array' or jsonb_array_length(d->'variants') not between 1 and 8 then raise exception 'invalid variants' using errcode='22023';end if;
  for v in select value from jsonb_array_elements(d->'variants') loop
   if jsonb_typeof(v) is distinct from 'object' or not(v ?& array['label','price_ec','stock']) or v-array['label','price_ec','stock']<>'{}'::jsonb or
    jsonb_typeof(v->'label') is distinct from 'string' or length(btrim(v->>'label')) not between 1 and 80 or
    jsonb_typeof(v->'price_ec') is distinct from 'number' or coalesce(v->>'price_ec','')!~'^[0-9]{1,10}$' or
    jsonb_typeof(v->'stock') is distinct from 'number' or coalesce(v->>'stock','')!~'^[0-9]{1,5}$' then raise exception 'invalid variant' using errcode='22023';end if;
   if (v->>'price_ec')::bigint not between 1 and 1000000000 or (v->>'stock')::int not between 0 and 10000 then raise exception 'invalid price/stock' using errcode='22023';end if;
   n:=lower(btrim(v->>'label'));if n=any(labels) then raise exception 'duplicate variant' using errcode='22023';end if;labels:=array_append(labels,n);
  end loop;
  if s='collection' and d->'master' is distinct from 'null'::jsonb then raise exception 'physical master forbidden' using errcode='22023';end if;
  if s='market' and (d->'master' is null or d->'master'='null'::jsonb) then
   if strict_submit then raise exception 'private file reference required' using errcode='22023';end if;
  elsif s='market' then
   if jsonb_typeof(d->'master') is distinct from 'string' or d->>'master' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then raise exception 'invalid private file' using errcode='22023';end if;
   master:=(d->>'master')::uuid;
   if not exists(select 1 from public.eoh_stage_creator_files f join public.eoh_stage_creator_submissions c on c.id=f.submission_id where f.submission_id=master and f.creator_id=u and c.creator_id=u and c.synthetic_only and f.state='uploaded') then raise exception 'private file ownership/confirmation required' using errcode='42501';end if;
  end if;
 end if;
end $$;
create function eoh_stage_producer_private.snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare a boolean:=eoh_stage_producer_private.author(); scopes text[]:=array(select s from unnest(array['profile','market','collection']) s where eoh_stage_producer_private.reviewer(s)); u uuid:=auth.uid();
begin
 if not a and cardinality(scopes)=0 then raise exception 'producer access denied' using errcode='42501';end if;
 return jsonb_build_object('actor',u,'synthetic_only',true,'author',a,'review',to_jsonb(scopes),'profile_ready',exists(select 1 from eoh_stage_producer_private.records where owner=u and section='profile' and approved_data is not null),
 'records',coalesce((select jsonb_agg(to_jsonb(q)) from (select r.id,r.section,r.state,r.version,(r.owner=u) own,r.data->>'title' title,coalesce(p.published,false) listed,r.approved_version from eoh_stage_producer_private.records r left join eoh_stage_commerce_private.products p on p.id=r.id where eoh_stage_producer_private.allowed(r) order by r.updated_at desc,r.id limit 100) q),'[]'::jsonb),
 'files',case when a then coalesce((select jsonb_agg(to_jsonb(q)) from (select distinct on (c.id) c.id,c.title,f.mime_type,f.size_bytes from public.eoh_stage_creator_submissions c join public.eoh_stage_creator_files f on f.submission_id=c.id where c.creator_id=u and f.creator_id=u and c.synthetic_only and f.state='uploaded' order by c.id,f.created_at desc limit 50) q),'[]'::jsonb) else '[]'::jsonb end);
end $$;
create function eoh_stage_producer_private.detail(p_id uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r eoh_stage_producer_private.records;
begin
 select * into r from eoh_stage_producer_private.records where id=p_id;
 if not found or not eoh_stage_producer_private.allowed(r) then raise exception 'producer record denied' using errcode='42501';end if;
 return jsonb_build_object('id',r.id,'section',r.section,'version',r.version,'state',r.state,'own',r.owner=auth.uid(),'data',r.data,'note',r.note,'approved_version',r.approved_version,'profile_ready',exists(select 1 from eoh_stage_producer_private.records p where p.owner=r.owner and p.section='profile' and p.approved_data is not null),'catalog_linked',exists(select 1 from eoh_stage_commerce_private.products p where p.id=r.id and p.test_only),'history',coalesce((select jsonb_agg(version order by version desc) from eoh_stage_producer_private.approved_revisions where record_id=r.id),'[]'::jsonb));
end $$;
create function eoh_stage_producer_private.change(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); r eoh_stage_producer_private.records; prior eoh_stage_producer_private.events; s text; fp text; receipt jsonb; v jsonb; a boolean; reviewed boolean; d jsonb;
begin
 if u is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or p_id is null or p_request is null or p_action is null or p_action not in ('create','save','submit','return','approve','revise','archive','place') or p_data is null or jsonb_typeof(p_data)<>'object' or length(p_data::text)>425000 then raise exception 'invalid producer request' using errcode='22023';end if;
 -- Match existing commerce and delegation lock order; mutation is serial and no stock overwrite.
 perform pg_advisory_xact_lock(19841214,4124); perform pg_advisory_xact_lock(20261225,471); perform pg_advisory_xact_lock(20261226,2628);
 a:=eoh_stage_producer_private.author();
 select * into r from eoh_stage_producer_private.records where id=p_id for update;
 if p_action='create' then
  s:=p_data->>'section'; if not a or s is null or s not in ('profile','market','collection') then raise exception 'producer author denied' using errcode='42501';end if;
 else
  if not found then raise exception 'producer record denied' using errcode='42501';end if;s:=r.section;
  if p_action in ('save','submit','revise','archive') then
   if not a or r.owner<>u then raise exception 'producer owner denied' using errcode='42501';end if;
  elsif r.owner=u or not eoh_stage_producer_private.reviewer(s) then raise exception 'independent scoped reviewer required' using errcode='42501';end if;
 end if;
 fp:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex');
 select * into prior from eoh_stage_producer_private.events where request_id=p_request;
 if found then if prior.actor<>u or prior.record_id<>p_id or prior.fingerprint<>fp then raise exception 'replay mismatch' using errcode='22023';end if;return prior.result;end if;
 if (select count(*) from eoh_stage_producer_private.events)>=1000 then raise exception 'producer audit quota' using errcode='22023';end if;
 if p_action='create' then
  if p_expected is not null or r.id is not null or p_data-array['section','data','synthetic_confirmation']<>'{}'::jsonb or p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' or (select count(*) from eoh_stage_producer_private.records where owner=u)>=7 or (select count(*) from eoh_stage_producer_private.records)>=100 then raise exception 'invalid create or quota' using errcode='22023';end if;
  d:=p_data->'data'; perform eoh_stage_producer_private.validate(s,d,u,false);
  insert into eoh_stage_producer_private.records(id,owner,section,state,version,data) values(p_id,u,s,'draft',1,d) returning * into r;
 else
  if p_expected is distinct from r.version then raise exception 'stale producer record' using errcode='40001';end if;
  if p_action='save' then
   if r.state not in ('draft','returned') or p_data-array['data']<>'{}'::jsonb then raise exception 'save not allowed' using errcode='22023';end if;
   d:=p_data->'data';perform eoh_stage_producer_private.validate(s,d,u,false);
   if exists(select 1 from eoh_stage_commerce_private.products where id=r.id) and d->'variants' is distinct from r.approved_data->'variants' then raise exception 'existing stock and prices protected' using errcode='22023';end if;
   update eoh_stage_producer_private.records set data=d,state='draft',note='',version=version+1,updated_at=now() where id=p_id returning * into r;
  elsif p_action='submit' then
   if r.state not in ('draft','returned') or p_data<>'{}'::jsonb then raise exception 'submit not allowed' using errcode='22023';end if;
   perform eoh_stage_producer_private.validate(s,r.data,u,true);
   if s<>'profile' and not exists(select 1 from eoh_stage_producer_private.records where owner=u and section='profile' and approved_data is not null) then raise exception 'approved producer profile required' using errcode='22023';end if;
   update eoh_stage_producer_private.records set state='submitted',note='',version=version+1,updated_at=now() where id=p_id returning * into r;
  elsif p_action='return' then
   if r.state<>'submitted' or p_data-array['note']<>'{}'::jsonb or jsonb_typeof(p_data->'note') is distinct from 'string' or length(btrim(p_data->>'note')) not between 1 and 500 then raise exception 'return not allowed' using errcode='22023';end if;
   update eoh_stage_producer_private.records set state='returned',note=p_data->>'note',version=version+1,updated_at=now() where id=p_id returning * into r;
  elsif p_action='approve' then
   if r.state<>'submitted' or p_data<>'{}'::jsonb then raise exception 'approve not allowed' using errcode='22023';end if;
   perform eoh_stage_producer_private.validate(s,r.data,r.owner,true);
   if s<>'profile' and not exists(select 1 from eoh_stage_producer_private.records where owner=r.owner and section='profile' and approved_data is not null) then raise exception 'approved producer profile required' using errcode='22023';end if;
   if exists(select 1 from eoh_stage_commerce_private.products where id=r.id and seller_id=r.owner and test_only and channel='collection' and kind='physical') then
    update eoh_stage_commerce_private.products set title=r.data->>'title' where id=r.id and seller_id=r.owner and test_only;
    update eoh_stage_producer_private.records set state='placed',approved_data=data,approved_version=version+1,version=version+1,note='',updated_at=now() where id=p_id returning * into r;
   else
    update eoh_stage_producer_private.records set state='approved',approved_data=data,approved_version=version+1,version=version+1,note='',updated_at=now() where id=p_id returning * into r;
   end if;
   insert into eoh_stage_producer_private.approved_revisions(record_id,version,data) values(r.id,r.version,r.approved_data);
  elsif p_action='revise' then
   if r.state not in ('approved','placed') or p_data<>'{}'::jsonb then raise exception 'revise not allowed' using errcode='22023';end if;
   update eoh_stage_producer_private.records set state='draft',version=version+1,updated_at=now() where id=p_id returning * into r;
  elsif p_action='archive' then
   if s='profile' or exists(select 1 from eoh_stage_commerce_private.products where id=r.id) or r.state not in ('draft','returned','approved') or p_data<>'{}'::jsonb then raise exception 'archive not allowed' using errcode='22023';end if;
   update eoh_stage_producer_private.records set state='archived',version=version+1,updated_at=now() where id=p_id returning * into r;
  elsif p_action='place' then
   if s<>'collection' or r.state<>'approved' or p_data<>'{}'::jsonb or r.approved_version is distinct from r.version then raise exception 'only approved physical catalogue placement; digital delivery gated' using errcode='22023';end if;
   perform eoh_stage_producer_private.validate(s,r.approved_data,r.owner,true);
   if not exists(select 1 from eoh_stage_producer_private.records where owner=r.owner and section='profile' and approved_data is not null) then raise exception 'approved producer profile required' using errcode='22023';end if;
   insert into eoh_stage_commerce_private.products(id,seller_id,title,kind,channel,published,object_path,file_sha256,file_bytes,file_ready,test_only) values(r.id,r.owner,r.approved_data->>'title','physical','collection',false,null,null,null,false,true);
   for v in select value from jsonb_array_elements(r.approved_data->'variants') loop
    insert into eoh_stage_commerce_private.variants(id,product_id,label,price_ec,stock,test_only) values(gen_random_uuid(),r.id,v->>'label',(v->>'price_ec')::bigint,(v->>'stock')::int,true);
   end loop;
   update eoh_stage_producer_private.records set state='placed',version=version+1,updated_at=now() where id=p_id returning * into r;
  end if;
 end if;
 receipt:=jsonb_build_object('id',r.id,'section',r.section,'version',r.version,'state',r.state);
 insert into eoh_stage_producer_private.events(request_id,actor,record_id,action,fingerprint,result) values(p_request,u,r.id,p_action,fp,receipt);
 return receipt;
end $$;
create function eoh_stage_producer_private.history(p_id uuid,p_version integer) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r eoh_stage_producer_private.records; d jsonb;
begin
 select * into r from eoh_stage_producer_private.records where id=p_id;
 if not found or not eoh_stage_producer_private.allowed(r) then raise exception 'producer history denied' using errcode='42501';end if;
 select data into d from eoh_stage_producer_private.approved_revisions where record_id=p_id and version=p_version;
 if not found then raise exception 'revision unavailable' using errcode='22023';end if;
 return jsonb_build_object('id',p_id,'version',p_version,'data',d);
end $$;
create function eoh_stage_producer_private.storefront(p_product uuid) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare r eoh_stage_producer_private.records; p eoh_stage_producer_private.records;
begin
 if auth.uid() is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' or not exists(select 1 from eoh_stage_commerce_private.members where user_id=auth.uid() and active and test_only and (can_buy or can_review)) then raise exception 'storefront access denied' using errcode='42501';end if;
 select r0.* into r from eoh_stage_producer_private.records r0 join eoh_stage_commerce_private.products c on c.id=r0.id and c.seller_id=r0.owner where r0.id=p_product and r0.section='collection' and r0.approved_data is not null and c.published and c.test_only and c.kind='physical' and c.channel='collection';
 if not found then return null;end if;
 select * into p from eoh_stage_producer_private.records where owner=r.owner and section='profile' and approved_data is not null;
 if not found then return null;end if;
 return jsonb_build_object('product',r.id,'title',r.approved_data->>'title','description',r.approved_data->>'description','gallery',r.approved_data->'gallery','producer',p.approved_data->>'title','story',p.approved_data->>'description','country',p.approved_data->>'country','logo',p.approved_data->'gallery'->>0);
end $$;
-- Only narrow public invoker wrappers. Private tables remain inaccessible.
create function public.eoh_stage_producer_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$ select eoh_stage_producer_private.snapshot() $$;
create function public.eoh_stage_producer_detail(p_id uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select eoh_stage_producer_private.detail(p_id) $$;
create function public.eoh_stage_producer_change(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$ select eoh_stage_producer_private.change(p_action,p_id,p_expected,p_request,p_data) $$;
create function public.eoh_stage_producer_history(p_id uuid,p_version integer) returns jsonb language sql stable security invoker set search_path='' as $$ select eoh_stage_producer_private.history(p_id,p_version) $$;
create function public.eoh_stage_producer_storefront(p_product uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select eoh_stage_producer_private.storefront(p_product) $$;
revoke all on all functions in schema eoh_stage_producer_private from public,anon,authenticated;
grant execute on function eoh_stage_producer_private.snapshot(),eoh_stage_producer_private.detail(uuid),eoh_stage_producer_private.change(text,uuid,integer,uuid,jsonb),eoh_stage_producer_private.history(uuid,integer),eoh_stage_producer_private.storefront(uuid) to authenticated;
revoke all on function public.eoh_stage_producer_snapshot(),public.eoh_stage_producer_detail(uuid),public.eoh_stage_producer_change(text,uuid,integer,uuid,jsonb),public.eoh_stage_producer_history(uuid,integer),public.eoh_stage_producer_storefront(uuid) from public,anon,authenticated;
grant execute on function public.eoh_stage_producer_snapshot(),public.eoh_stage_producer_detail(uuid),public.eoh_stage_producer_change(text,uuid,integer,uuid,jsonb),public.eoh_stage_producer_history(uuid,integer),public.eoh_stage_producer_storefront(uuid) to authenticated;
commit;
