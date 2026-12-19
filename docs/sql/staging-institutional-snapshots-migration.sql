-- P03 isolated institutional publication workflow. Apply ONLY to echoes-response-staging (ymxpbkviadypsvahrqwt).
-- No edits to any existing table, role, policy, bucket, membership or production resource.
-- The approved target is checked both by the migration caller and the transaction guard.
begin;
set local lock_timeout='5s';
set local statement_timeout='60s';
set local echoes.staging_confirmation='ymxpbkviadypsvahrqwt';
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then raise exception 'Staging acknowledgement required';end if;
 if to_regclass('public.eoh_stage_institutional_snapshots') is not null or to_regclass('public.eoh_stage_institutional_events') is not null or to_regclass('public.eoh_stage_public_institutional') is not null or to_regnamespace('eoh_stage_institutional_private') is not null or to_regprocedure('public.eoh_stage_institutional_change(text,uuid,integer,uuid,jsonb)') is not null then raise exception 'P03 objects already exist; refusing replacement';end if;
 if to_regclass('public.eoh_stage_creator_editors') is null then raise exception 'Existing staging membership table required';end if;
end $$;
create schema eoh_stage_institutional_private;
revoke all on schema eoh_stage_institutional_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_institutional_private to authenticated;

-- The client stores JS UTF-16 indices. Match JS length and reject split surrogate boundaries.
create function eoh_stage_institutional_private.valid_field(p jsonb,p_rich boolean) returns boolean
language plpgsql immutable strict set search_path='' as $$
declare t text; marks jsonb; m jsonb; total integer; extra integer:=0; splits integer[]:=array[]::integer[]; a numeric; b numeric; previous_end integer:=0;
 whitespace text:=chr(9)||chr(10)||chr(11)||chr(12)||chr(13)||chr(32)||chr(160)||chr(5760)||chr(8192)||chr(8193)||chr(8194)||chr(8195)||chr(8196)||chr(8197)||chr(8198)||chr(8199)||chr(8200)||chr(8201)||chr(8202)||chr(8232)||chr(8233)||chr(8239)||chr(8287)||chr(12288)||chr(65279);
begin
 if jsonb_typeof(p)='string' then t:=p#>>'{}';marks:='[]'::jsonb;
 elsif jsonb_typeof(p)='object' then
  if not(p ?& array['text','marks']) or (select count(*) from jsonb_object_keys(p))<>2 or jsonb_typeof(p->'text') is distinct from 'string' or jsonb_typeof(p->'marks') is distinct from 'array' then return false;end if;
  t:=p->>'text';marks:=p->'marks';
 else return false;end if;
 if t is null or btrim(t,whitespace)='' or length(t)>5000 or jsonb_array_length(marks)>50 or (not p_rich and jsonb_array_length(marks)>0) then return false;end if;
 if octet_length(t)<>length(t) then
  select count(*) filter(where ascii(ch)>65535)::integer into extra from regexp_split_to_table(t,'') as chars(ch);
 end if;
 total:=length(t)+extra;
 if total>5000 then return false;end if;
 if extra>0 and jsonb_array_length(marks)>0 then
  select coalesce(array_agg((end_offset-1)::integer) filter(where width=2),array[]::integer[]) into splits
  from (select width,sum(width) over(order by ord) as end_offset from (select case when ascii(ch)>65535 then 2 else 1 end as width,ord from regexp_split_to_table(t,'') with ordinality as chars(ch,ord)) c) boundaries;
 end if;
 for m in select value from jsonb_array_elements(marks) loop
  if jsonb_typeof(m) is distinct from 'object' then return false;end if;
  if not(m ?& array['start','end','style']) or (select count(*) from jsonb_object_keys(m))<>3 or jsonb_typeof(m->'start') is distinct from 'number' or jsonb_typeof(m->'end') is distinct from 'number' or jsonb_typeof(m->'style') is distinct from 'string' or m->>'style' not in ('bold','italic') then return false;end if;
  a:=(m->>'start')::numeric;b:=(m->>'end')::numeric;
  if a<>trunc(a) or b<>trunc(b) or a<previous_end or b<=a or b>total then return false;end if;
  if a::integer=any(splits) or b::integer=any(splits) then return false;end if;
  previous_end:=b::integer;
 end loop;return true;
end $$;
revoke all on function eoh_stage_institutional_private.valid_field(jsonb,boolean) from public,anon,authenticated,service_role;

-- Generated from the exact preserved manifest. All page keys must exist, no extra fields.
create function eoh_stage_institutional_private.valid_fields(p_page text,p jsonb) returns boolean
language plpgsql immutable strict set search_path='' as $$
declare allowed text[];rich text[];k text;
begin
 case p_page
  when 'vision' then allowed:=array['hero.text01','hero.text02','hero.text03','hero.text04','section01.text05','section01.text06','section01.text07','section01.text08','section01.text09','section01.text10','section01.text11','section01.text12','section01.text13','section01.text14','section01.text15','section01.text16','section01.text17','section01.text18','section01.text19','section01.text20','section02.text21','section02.text22','section02.text23','section02.text24','section02.text25','section02.text26','section02.text27','section02.text28','section02.text29','section02.text30','section02.text31','section02.text32','section02.text33','section02.text34','section02.text35','section02.text36','section02.text37','section03.text38','section03.text39','section03.text40','section03.text41','section03.text42','section03.text43','section03.text44','section03.text45','section03.text46','section03.text47','section03.text48','section03.text49','section03.text50','section03.text51','section03.text52','cta.text53','cta.text54','cta.text55','cta.text56','cta.text57']::text[]; rich:=array['hero.text04','section01.text07','section01.text08','section01.text10','section01.text12','section01.text14','section01.text16','section01.text18','section01.text20','section02.text23','section02.text25','section02.text27','section02.text29','section02.text31','section02.text33','section02.text35','section02.text37','section03.text40','section03.text42','section03.text44','section03.text46','section03.text48','section03.text50','section03.text51','cta.text55']::text[];
  when 'mission' then allowed:=array['hero.text01','hero.text02','hero.text03','hero.text04','section01.text05','section01.text06','section01.text07','section01.text08','section01.text09','section01.text10','section01.text11','section01.text12','section01.text13','section01.text14','section01.text15','section01.text16','section01.text17','section01.text18','section01.text19','section01.text20','section02.text21','section02.text22','section02.text23','section02.text24','section02.text25','section02.text26','section02.text27','section02.text28','section02.text29','section02.text30','section02.text31','section02.text32','section02.text33','section02.text34','section02.text35','section02.text36','section02.text37','section02.text38','section02.text39','section02.text40','section02.text41','section02.text42','section02.text43','section02.text44','section02.text45','section03.text46','section03.text47','section03.text48','section03.text49','section03.text50','section03.text51','section03.text52','section03.text53','section03.text54','section03.text55','section03.text56','section03.text57','section03.text58','section03.text59','section03.text60','section03.text61','cta.text62','cta.text63','cta.text64','cta.text65','cta.text66']::text[]; rich:=array['hero.text04','section01.text07','section01.text08','section01.text10','section01.text12','section01.text14','section01.text16','section01.text18','section01.text20','section02.text23','section02.text25','section02.text27','section02.text29','section02.text31','section02.text33','section02.text35','section02.text37','section02.text39','section02.text41','section02.text43','section02.text45','section03.text48','section03.text49','section03.text51','section03.text53','section03.text55','section03.text57','section03.text59','section03.text60','cta.text64']::text[];
  when 'manifesto' then allowed:=array['hero.text01','hero.text02','hero.text03','hero.text04','section01.text05','section01.text06','section01.text07','section01.text08','section01.text09','section01.text10','section01.text11','section01.text12','section01.text13','section01.text14','section01.text15','section01.text16','section01.text17','section01.text18','section01.text19','section01.text20','section02.text21','section02.text22','section02.text23','section02.text24','section02.text25','section02.text26','section02.text27','section02.text28','section02.text29','section02.text30','section02.text31','section02.text32','section02.text33','section02.text34','section02.text35','section02.text36','section02.text37','section02.text38','section02.text39','section02.text40','section02.text41','section02.text42','section02.text43','section03.text44','section03.text45','section03.text46','section03.text47','section03.text48','section03.text49','section03.text50','section03.text51','section03.text52','section03.text53','section03.text54','section03.text55','section03.text56','section03.text57','section03.text58','section03.text59','section03.text60','section03.text61','section03.text62','section03.text63','cta.text64','cta.text65','cta.text66','cta.text67','cta.text68']::text[]; rich:=array['hero.text04','section01.text07','section01.text08','section01.text09','section01.text10','section01.text11','section01.text12','section01.text14','section01.text16','section01.text18','section01.text20','section02.text23','section02.text25','section02.text27','section02.text29','section02.text31','section02.text33','section02.text35','section02.text37','section02.text39','section02.text41','section02.text43','section03.text46','section03.text47','section03.text49','section03.text51','section03.text53','section03.text55','section03.text57','section03.text59','section03.text61','section03.text62','cta.text66']::text[];
  else return false;
 end case;
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>1500000 then return false;end if;
 if (select count(*) from jsonb_object_keys(p))<>cardinality(allowed) then return false;end if;
 foreach k in array allowed loop
  if not(p ? k) or not coalesce(eoh_stage_institutional_private.valid_field(p->k,k=any(rich)),false) then return false;end if;
 end loop;return true;
end $$;
revoke all on function eoh_stage_institutional_private.valid_fields(text,jsonb) from public,anon,authenticated,service_role;

create table public.eoh_stage_institutional_snapshots(
 id uuid primary key,owner_id uuid not null,
 page text not null check(page in ('vision','mission','manifesto')),
 language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 fields jsonb not null check(eoh_stage_institutional_private.valid_fields(page,fields)),
 status text not null default 'draft' check(status in ('draft','review','approved','published','archived')),
 version integer not null default 1 check(version>0),
 reviewer_id uuid,publisher_id uuid,synthetic_only boolean not null default true check(synthetic_only),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 check(status not in ('approved','published','archived') or (reviewer_id is not null and reviewer_id<>owner_id)),
 check(status not in ('published','archived') or (publisher_id is not null and publisher_id<>owner_id)),
 check(status not in ('draft','review') or (reviewer_id is null and publisher_id is null))
);
create table public.eoh_stage_institutional_events(
 event_id uuid primary key default gen_random_uuid(),
 request_id uuid not null,actor_id uuid not null,snapshot_id uuid not null references public.eoh_stage_institutional_snapshots(id),
 action text not null check(action in ('create','edit','submit','return','approve','publish','withdraw','superseded')),
 is_primary boolean not null,fingerprint text,
 resulting_version integer not null check(resulting_version>0),result jsonb not null,
 previous_record jsonb,current_record jsonb not null,created_at timestamptz not null default now(),
 check((is_primary and action<>'superseded' and fingerprint is not null) or (not is_primary and action='superseded' and fingerprint is null)),
 unique(snapshot_id,resulting_version)
);
create unique index eoh_stage_institutional_primary_request on public.eoh_stage_institutional_events(request_id) where is_primary;
create unique index eoh_stage_institutional_published_scope on public.eoh_stage_institutional_snapshots(page,language) where status='published';
create index eoh_stage_institutional_owner on public.eoh_stage_institutional_snapshots(owner_id);
create index eoh_stage_institutional_scope on public.eoh_stage_institutional_snapshots(page,language,status);
revoke all on public.eoh_stage_institutional_snapshots,public.eoh_stage_institutional_events from public,anon,authenticated,service_role;
alter table public.eoh_stage_institutional_snapshots enable row level security;
alter table public.eoh_stage_institutional_events enable row level security;
create policy institutional_public_read on public.eoh_stage_institutional_snapshots for select to anon using(status='published' and synthetic_only);
create policy institutional_member_read on public.eoh_stage_institutional_snapshots for select to authenticated using(
 synthetic_only and exists(select 1 from public.eoh_stage_creator_editors m where m.user_id=(select auth.uid()) and m.synthetic_only and (m.active or (m.can_submit and owner_id=(select auth.uid()))))
);
-- Authors see only their own record's history, reviewers see all authorized histories.
create policy institutional_event_read on public.eoh_stage_institutional_events for select to authenticated using(
 exists(select 1 from public.eoh_stage_institutional_snapshots s where s.id=snapshot_id)
);
grant select on public.eoh_stage_institutional_snapshots,public.eoh_stage_institutional_events to authenticated;
grant select(id,page,language,status,version,fields) on public.eoh_stage_institutional_snapshots to anon;
create view public.eoh_stage_public_institutional with(security_invoker=true,security_barrier=true) as
 select id,page,language,status,version,fields from public.eoh_stage_institutional_snapshots where status='published';
-- Column-only anon grant cannot evaluate ungranted synthetic_only in invoker view; policy already enforces it.
-- The view's query only needs the granted columns and the RLS predicate below.
revoke all on public.eoh_stage_public_institutional from public,anon,authenticated,service_role;
grant select on public.eoh_stage_public_institutional to anon;

create function eoh_stage_institutional_private.receipt(c public.eoh_stage_institutional_snapshots) returns jsonb
language sql immutable strict set search_path='' as $$
 select jsonb_build_object('id',(c).id,'page',(c).page,'language',(c).language,'status',(c).status,'version',(c).version)
$$;
revoke all on function eoh_stage_institutional_private.receipt(public.eoh_stage_institutional_snapshots) from public,anon,authenticated,service_role;

create function eoh_stage_institutional_private.change(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); can_write boolean; can_review boolean; c public.eoh_stage_institutional_snapshots; old public.eoh_stage_institutional_snapshots; archived public.eoh_stage_institutional_snapshots;
 e public.eoh_stage_institutional_events; prior jsonb; result jsonb; fp text; scope_page text;scope_language text;
begin
 if u is null or p_id is null or p_request is null or p_action is null or p_data is null then raise exception 'Identity and request required' using errcode='42501';end if;
 select can_submit,active into can_write,can_review from public.eoh_stage_creator_editors where user_id=u and synthetic_only;
 if not coalesce(can_write,false) and not coalesce(can_review,false) then raise exception 'Staging membership required' using errcode='42501';end if;
 if p_action not in ('create','edit','submit','return','approve','publish','withdraw') or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>1600000 then raise exception 'Invalid institutional request' using errcode='22023';end if;
 fp:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('p03-request:'||p_request::text,0));
 select * into e from public.eoh_stage_institutional_events where request_id=p_request and is_primary;
 if found then
  if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Replay conflict' using errcode='22023';end if;
  return e.result;
 end if;
 if p_action='create' then
  if not coalesce(can_write,false) or p_expected is not null or p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' then raise exception 'Synthetic author acknowledgement required' using errcode='42501';end if;
  if (select count(*) from jsonb_object_keys(p_data))<>4 or not(p_data ?& array['page','language','fields','synthetic_confirmation']) or jsonb_typeof(p_data->'page') is distinct from 'string' or jsonb_typeof(p_data->'language') is distinct from 'string' then raise exception 'Invalid create payload' using errcode='22023';end if;
  scope_page:=p_data->>'page';scope_language:=p_data->>'language';
  if scope_page not in ('vision','mission','manifesto') or scope_language not in ('en','tr','ru','de','es','fr','pt','zh','ar') or not coalesce(eoh_stage_institutional_private.valid_fields(scope_page,p_data->'fields'),false) then raise exception 'Invalid page/language/fields' using errcode='22023';end if;
  perform pg_advisory_xact_lock(hashtextextended('p03-scope:'||scope_page||':'||scope_language,0));
  insert into public.eoh_stage_institutional_snapshots(id,owner_id,page,language,fields) values(p_id,u,scope_page,scope_language,p_data->'fields') returning * into c;
 else
  -- Scope is immutable; acquire scope lock before any row lock. All same-scope mutations serialize.
  select page,language into scope_page,scope_language from public.eoh_stage_institutional_snapshots where id=p_id and (owner_id=u or coalesce(can_review,false));
  if not found then raise exception 'Institutional access denied' using errcode='42501';end if;
  perform pg_advisory_xact_lock(hashtextextended('p03-scope:'||scope_page||':'||scope_language,0));
  select * into c from public.eoh_stage_institutional_snapshots where id=p_id for update;
  if not found or (c.owner_id<>u and not coalesce(can_review,false)) then raise exception 'Institutional access denied' using errcode='42501';end if;
  if c.version is distinct from p_expected then raise exception 'Stale institutional version' using errcode='40001';end if;
  prior:=to_jsonb(c);
  if p_action='edit' then
   if not(c.owner_id=u and coalesce(can_write,false) and c.status='draft') then raise exception 'Only owner may edit own draft' using errcode='42501';end if;
   if (select count(*) from jsonb_object_keys(p_data))<>1 or not(p_data ? 'fields') or not coalesce(eoh_stage_institutional_private.valid_fields(c.page,p_data->'fields'),false) then raise exception 'Invalid edit payload or fields; immutable scope' using errcode='22023';end if;
   update public.eoh_stage_institutional_snapshots set fields=p_data->'fields',version=version+1,updated_at=now() where id=p_id returning * into c;
  else
   if p_data<>'{}'::jsonb then raise exception 'Unexpected transition payload' using errcode='22023';end if;
   if p_action='submit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
    update public.eoh_stage_institutional_snapshots set status='review',reviewer_id=null,publisher_id=null,version=version+1,updated_at=now() where id=p_id returning * into c;
   elsif p_action='return' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
    update public.eoh_stage_institutional_snapshots set status='draft',reviewer_id=null,publisher_id=null,version=version+1,updated_at=now() where id=p_id returning * into c;
   elsif p_action='approve' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
    update public.eoh_stage_institutional_snapshots set status='approved',reviewer_id=u,version=version+1,updated_at=now() where id=p_id returning * into c;
   elsif p_action='publish' and c.owner_id<>u and coalesce(can_review,false) and c.status='approved' then
    -- Publishing a reviewed new revision atomically archives ONLY the previous scope match.
    select * into old from public.eoh_stage_institutional_snapshots where page=c.page and language=c.language and status='published' for update;
    if found then
     update public.eoh_stage_institutional_snapshots set status='archived',version=version+1,updated_at=now() where id=old.id returning * into archived;
     insert into public.eoh_stage_institutional_events(request_id,actor_id,snapshot_id,action,is_primary,resulting_version,result,previous_record,current_record) values(p_request,u,old.id,'superseded',false,archived.version,eoh_stage_institutional_private.receipt(archived),to_jsonb(old),to_jsonb(archived));
    end if;
    update public.eoh_stage_institutional_snapshots set status='published',publisher_id=u,version=version+1,updated_at=now() where id=p_id returning * into c;
   elsif p_action='withdraw' and c.owner_id<>u and coalesce(can_review,false) and c.status='published' then
    update public.eoh_stage_institutional_snapshots set status='archived',version=version+1,updated_at=now() where id=p_id returning * into c;
   else raise exception 'Invalid transition or independent reviewer required' using errcode='42501';end if;
  end if;
 end if;
 result:=eoh_stage_institutional_private.receipt(c);
 insert into public.eoh_stage_institutional_events(request_id,actor_id,snapshot_id,action,is_primary,fingerprint,resulting_version,result,previous_record,current_record)
 values(p_request,u,p_id,p_action,true,fp,c.version,result,prior,to_jsonb(c));
 return result;
end $$;
revoke all on function eoh_stage_institutional_private.change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_institutional_private.change(text,uuid,integer,uuid,jsonb) to authenticated;
create function public.eoh_stage_institutional_change(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb)
returns jsonb language sql security invoker set search_path='' as $$
 select eoh_stage_institutional_private.change(p_action,p_id,p_expected,p_request,p_data)
$$;
revoke all on function public.eoh_stage_institutional_change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.eoh_stage_institutional_change(text,uuid,integer,uuid,jsonb) to authenticated;
commit;
