-- P06 ONLY: echoes-response-staging (ymxpbkviadypsvahrqwt).
-- No real identities or data. No alteration of pre-existing policies/objects.
begin;
do $$begin
 if exists(select 1 from pg_namespace where nspname='eoh_stage_citizenship_private')
 or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_citizenship_%')
 or exists(select 1 from storage.buckets where id='eoh-stage-citizenship-synthetic')
 or exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'eoh_stage_citizenship_%') then raise exception 'P06 collision';end if;
 if (select relrowsecurity from pg_class where oid='storage.objects'::regclass) is not true then raise exception 'Storage RLS required';end if;
end$$;
create schema eoh_stage_citizenship_private;
revoke all on schema eoh_stage_citizenship_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_citizenship_private to authenticated;
create function eoh_stage_citizenship_private.valid_text(p text,n integer) returns boolean language sql immutable set search_path='' as $$
 select coalesce(char_length(p) between 1 and n and p~'[^[:space:]]' and regexp_replace(p,E'[\n\r\t]','','g') !~ '[[:cntrl:]]',false)
$$;
create table eoh_stage_citizenship_private.roles(
 actor uuid primary key,role text not null check(role in('applicant','reviewer')),active boolean not null default true,synthetic_only boolean not null default true check(synthetic_only)
);
create table eoh_stage_citizenship_private.applications(
 id uuid primary key default gen_random_uuid(),actor uuid not null unique references eoh_stage_citizenship_private.roles(actor),
 alias text not null check(eoh_stage_citizenship_private.valid_text(alias,60)),language text not null check(language in('tr','en','de','fr','es','pt','ru','zh','ar')),
 reason text not null check(eoh_stage_citizenship_private.valid_text(reason,400)),state text not null default 'draft' check(state in('draft','submitted','returned','rejected','approved','withdrawn')),
 consent boolean not null default false,review_note text not null default '' check(char_length(review_note)<=300),version integer not null default 1 check(version>0)
);
-- Reviewer sees only the last submitted copy, never edits in returned drafts.
create table eoh_stage_citizenship_private.submissions(
 application uuid primary key references eoh_stage_citizenship_private.applications(id),actor uuid not null references eoh_stage_citizenship_private.roles(actor),
 alias text not null,language text not null,reason text not null,state text not null check(state in('submitted','returned','rejected','approved','withdrawn')),
 review_note text not null default '',documents jsonb not null default '[]',version integer not null check(version>0)
);
create index p06_submissions_actor on eoh_stage_citizenship_private.submissions(actor);
create table eoh_stage_citizenship_private.profiles(
 actor uuid primary key references eoh_stage_citizenship_private.roles(actor),application uuid not null unique references eoh_stage_citizenship_private.applications(id),
 alias text not null check(eoh_stage_citizenship_private.valid_text(alias,60)),language text not null check(language in('tr','en','de','fr','es','pt','ru','zh','ar')),
 interests text[] not null default '{}' check(interests<@array['culture','education','media','community']::text[] and cardinality(interests)<=4),
 state text not null default 'active' check(state in('active','suspended','withdrawn')),directory boolean not null default false,review_note text not null default '' check(char_length(review_note)<=300),
 version integer not null default 1 check(version>0),check(state='active' or not directory)
);
create table eoh_stage_citizenship_private.notices(
 id uuid primary key default gen_random_uuid(),author uuid not null references eoh_stage_citizenship_private.roles(actor),
 title text not null check(eoh_stage_citizenship_private.valid_text(title,90)),body text not null check(eoh_stage_citizenship_private.valid_text(body,1000)),
 language text not null check(language in('tr','en','de','fr','es','pt','ru','zh','ar')),
 state text not null default 'draft' check(state in('draft','published','withdrawn')),version integer not null default 1 check(version>0)
);
create index p06_notices_author on eoh_stage_citizenship_private.notices(author);
create table eoh_stage_citizenship_private.documents(
 id uuid primary key default gen_random_uuid(),application uuid not null references eoh_stage_citizenship_private.applications(id),
 owner uuid not null references eoh_stage_citizenship_private.roles(actor),title text not null check(eoh_stage_citizenship_private.valid_text(title,100)),
 path text not null unique,bytes integer not null check(bytes between 8 and 524288),sha256 text not null check(sha256~'^[0-9a-f]{64}$'),
 state text not null default 'reserved' check(state in('reserved','confirmed','withdrawn','released')),
 expires_at timestamptz not null default(clock_timestamp()+interval '20 minutes'),version integer not null default 1 check(version>0)
);
create index p06_docs_application on eoh_stage_citizenship_private.documents(application);
create index p06_docs_owner on eoh_stage_citizenship_private.documents(owner);
create table eoh_stage_citizenship_private.events(
 id uuid primary key default gen_random_uuid(),actor uuid not null references eoh_stage_citizenship_private.roles(actor),
 subject uuid references eoh_stage_citizenship_private.roles(actor),record_id uuid not null,op text not null,version integer not null,
 reviewer_visible boolean not null default false,happened_at timestamptz not null default clock_timestamp()
);
create index p06_events_actor on eoh_stage_citizenship_private.events(actor);
create index p06_events_subject on eoh_stage_citizenship_private.events(subject);
create table eoh_stage_citizenship_private.requests(
 actor uuid not null references eoh_stage_citizenship_private.roles(actor),request_id uuid not null,op text not null,target uuid,expected integer,payload jsonb not null,receipt jsonb not null,primary key(actor,request_id)
);
do $$declare t text;begin
 foreach t in array array['roles','applications','submissions','profiles','notices','documents','events','requests'] loop
 execute format('alter table eoh_stage_citizenship_private.%I enable row level security',t);
 execute format('revoke all on eoh_stage_citizenship_private.%I from public,anon,authenticated,service_role',t);
 execute format('create policy p06_default_deny on eoh_stage_citizenship_private.%I for all to public using (false) with check (false)',t);
 end loop;
end$$;
create function eoh_stage_citizenship_private.actor_role() returns text
language sql stable security definer set search_path='' as $$
 select role from eoh_stage_citizenship_private.roles where actor=(select auth.uid()) and active and synthetic_only
$$;
create function eoh_stage_citizenship_private.member_active(a uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from eoh_stage_citizenship_private.profiles p join eoh_stage_citizenship_private.roles r using(actor)
 where p.actor=a and p.state='active' and r.active and r.synthetic_only and r.role='applicant')
$$;
create function eoh_stage_citizenship_private.snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();rl text:=eoh_stage_citizenship_private.actor_role();member boolean;
begin
 if me is null or rl is null then raise exception 'P06 denied' using errcode='42501';end if;
 member:=rl='applicant' and eoh_stage_citizenship_private.member_active(me);
 return jsonb_build_object(
 'actor',me,'role',rl,
 'application',(select to_jsonb(a) from eoh_stage_citizenship_private.applications a where a.actor=me and rl='applicant'),
 'profile',(select to_jsonb(p) from eoh_stage_citizenship_private.profiles p where p.actor=me and rl='applicant'),
 'queue',case when rl='reviewer' then coalesce((select jsonb_agg(to_jsonb(s) order by s.application) from eoh_stage_citizenship_private.submissions s),'[]'::jsonb) else '[]'::jsonb end,
 'members',case when rl='reviewer' then coalesce((select jsonb_agg(jsonb_build_object('actor',p.actor,'alias',p.alias,'state',p.state,'version',p.version,'review_note',p.review_note) order by p.actor) from eoh_stage_citizenship_private.profiles p),'[]'::jsonb) else '[]'::jsonb end,
 'directory',case when member then coalesce((select jsonb_agg(jsonb_build_object('alias',p.alias,'language',p.language) order by p.alias,p.language) from eoh_stage_citizenship_private.profiles p where p.actor<>me and p.directory and eoh_stage_citizenship_private.member_active(p.actor)),'[]'::jsonb) else '[]'::jsonb end,
 'notices',coalesce((select jsonb_agg(case when rl='reviewer' then to_jsonb(n) else jsonb_build_object('title',n.title,'body',n.body,'language',n.language) end order by n.id) from eoh_stage_citizenship_private.notices n where rl='reviewer' or (member and n.state='published')),'[]'::jsonb),
 'docs',coalesce((select jsonb_agg(to_jsonb(d) order by d.id) from eoh_stage_citizenship_private.documents d where rl='applicant' and d.owner=me),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(e)-'reviewer_visible' order by e.happened_at,e.id) from eoh_stage_citizenship_private.events e where (rl='applicant' and e.subject=me) or (rl='reviewer' and (e.reviewer_visible or e.actor=me))),'[]'::jsonb)
 );
end$$;
-- Private sandbox, four global physical slots = 2 MiB maximum even for unverified files.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('eoh-stage-citizenship-synthetic','eoh-stage-citizenship-synthetic',false,524288,array['application/pdf']);
create function eoh_stage_citizenship_private.can_upload(p_path text,p_owner text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_owner is distinct from auth.uid()::text then return false;end if;
 perform pg_advisory_xact_lock(2026122006);
 return eoh_stage_citizenship_private.actor_role()='applicant' and exists(
 select 1 from eoh_stage_citizenship_private.documents d join eoh_stage_citizenship_private.applications a on a.id=d.application
 where d.path=p_path and d.owner=auth.uid() and d.state='reserved' and d.expires_at>clock_timestamp() and a.actor=auth.uid() and a.state in('draft','returned'))
 and not exists(select 1 from storage.objects where bucket_id='eoh-stage-citizenship-synthetic' and name=p_path);
end$$;
-- Owner verification only. No reviewer binary delivery or URL generation; metadata captured on submit.
create function eoh_stage_citizenship_private.can_read_verification(p_path text,p_owner text) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(auth.uid() is not null and p_owner=auth.uid()::text and eoh_stage_citizenship_private.actor_role()='applicant' and exists(
 select 1 from eoh_stage_citizenship_private.documents d join eoh_stage_citizenship_private.applications a on a.id=d.application
 where d.path=p_path and d.owner=auth.uid() and d.state in('reserved','confirmed') and a.actor=auth.uid() and a.state in('draft','returned')),false)
$$;
create policy eoh_stage_citizenship_upload on storage.objects for insert to authenticated
 with check(bucket_id='eoh-stage-citizenship-synthetic' and archived_at is null and not is_delete_marker and eoh_stage_citizenship_private.can_upload(name,owner_id));
create policy eoh_stage_citizenship_verify on storage.objects for select to authenticated
 using(bucket_id='eoh-stage-citizenship-synthetic' and archived_at is null and not is_delete_marker and eoh_stage_citizenship_private.can_read_verification(name,owner_id));
create function eoh_stage_citizenship_private.object_present(d eoh_stage_citizenship_private.documents) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from storage.objects o where o.bucket_id='eoh-stage-citizenship-synthetic' and o.name=(d).path and o.owner_id=(d).owner::text
 and o.archived_at is null and not o.is_delete_marker and o.metadata->>'size'=(d).bytes::text and o.metadata->>'mimetype'='application/pdf')
$$;

create function eoh_stage_citizenship_private.change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();rl text;prev eoh_stage_citizenship_private.requests;
 a eoh_stage_citizenship_private.applications;p eoh_stage_citizenship_private.profiles;n eoh_stage_citizenship_private.notices;d eoh_stage_citizenship_private.documents;
 keys text[];allowed text[];rid uuid;subject uuid;ver integer;st text;receipt jsonb;visible boolean:=false;ints text[];docs jsonb;num numeric;
begin
 if me is null or eoh_stage_citizenship_private.actor_role() is null then raise exception 'P06 denied' using errcode='42501';end if;
 if p_request is null or p_op is null or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>6000 then raise exception 'P06 invalid' using errcode='22023';end if;
 perform pg_advisory_xact_lock(2026122006);
 rl:=eoh_stage_citizenship_private.actor_role();
 if rl is null then raise exception 'P06 denied' using errcode='42501';end if;
 select * into prev from eoh_stage_citizenship_private.requests where actor=me and request_id=p_request;
 if found then
 if prev.op is distinct from p_op or prev.target is distinct from p_id or prev.expected is distinct from p_expected or prev.payload is distinct from p_data then raise exception 'P06 replay mismatch' using errcode='22023';end if;
 return prev.receipt;end if;
 if (select count(*) from eoh_stage_citizenship_private.requests)>=300 then raise exception 'P06 request quota' using errcode='22023';end if;
 allowed:=case p_op
 when 'application.create' then array['alias','language','reason'] when 'application.save' then array['alias','language','reason']
 when 'application.submit' then array['consent'] when 'application.withdraw' then array[]::text[]
 when 'application.approve' then array['note'] when 'application.return' then array['note'] when 'application.reject' then array['note']
 when 'profile.save' then array['alias','language','interests'] when 'profile.directory' then array['visible']
 when 'profile.suspend' then array['note'] when 'profile.reactivate' then array['note']
 when 'notice.create' then array['title','body','language'] when 'notice.publish' then array[]::text[] when 'notice.withdraw' then array[]::text[]
 when 'doc.reserve' then array['title','bytes','sha256','purpose'] when 'doc.confirm' then array['sha256'] when 'doc.release' then array[]::text[] when 'doc.withdraw' then array[]::text[]
 else null end;
 select coalesce(array_agg(key order by key),array[]::text[]) into keys from jsonb_object_keys(p_data) x(key);
 if allowed is null or cardinality(keys)<>cardinality(allowed) or not(keys<@allowed) then raise exception 'P06 exact payload required' using errcode='22023';end if;
 if exists(select 1 from jsonb_each(p_data) x where case when x.key in('consent','visible') then jsonb_typeof(x.value)<>'boolean' when x.key='interests' then jsonb_typeof(x.value)<>'array' when x.key='bytes' then jsonb_typeof(x.value)<>'number' else jsonb_typeof(x.value)<>'string' end) then raise exception 'P06 payload type' using errcode='22023';end if;
 if p_op in('application.create','notice.create') then
 if p_id is not null or p_expected is not null then raise exception 'P06 invalid target' using errcode='22023';end if;
 elsif p_id is null or p_expected is null or p_expected<1 then raise exception 'P06 invalid version' using errcode='22023';end if;

 if p_op='application.create' then
  if rl<>'applicant' then raise exception 'P06 denied' using errcode='42501';end if;
  if (select count(*) from eoh_stage_citizenship_private.applications)>=40 or exists(select 1 from eoh_stage_citizenship_private.applications where actor=me) then raise exception 'P06 quota/duplicate' using errcode='22023';end if;
  insert into eoh_stage_citizenship_private.applications(actor,alias,language,reason) values(me,p_data->>'alias',p_data->>'language',p_data->>'reason') returning * into a;
  rid:=a.id;subject:=me;ver:=a.version;st:=a.state;
 elsif p_op like 'application.%' then
  select * into a from eoh_stage_citizenship_private.applications where id=p_id;
  if not found then raise exception 'P06 denied' using errcode='42501';end if;
  if p_op in('application.approve','application.return','application.reject') then
   if rl<>'reviewer' or a.actor=me or not exists(select 1 from eoh_stage_citizenship_private.roles where actor=a.actor and role='applicant' and active and synthetic_only) then raise exception 'P06 denied' using errcode='42501';end if;
   if a.version<>p_expected or a.state<>'submitted' or not eoh_stage_citizenship_private.valid_text(p_data->>'note',300) then raise exception 'P06 stale/transition' using errcode='22023';end if;
   update eoh_stage_citizenship_private.applications set state=case p_op when 'application.approve' then 'approved' when 'application.return' then 'returned' else 'rejected' end,review_note=p_data->>'note',version=version+1 where id=a.id returning * into a;
   update eoh_stage_citizenship_private.submissions set state=a.state,review_note=a.review_note,version=a.version where application=a.id;
   if a.state='approved' then insert into eoh_stage_citizenship_private.profiles(actor,application,alias,language) values(a.actor,a.id,a.alias,a.language);end if;
   visible:=true;
  else
   if rl<>'applicant' or a.actor<>me then raise exception 'P06 denied' using errcode='42501';end if;
   if a.version<>p_expected then raise exception 'P06 stale' using errcode='22023';end if;
   if p_op='application.save' and a.state in('draft','returned') then
    update eoh_stage_citizenship_private.applications set alias=p_data->>'alias',language=p_data->>'language',reason=p_data->>'reason',consent=false,version=version+1 where id=a.id returning * into a;
   elsif p_op='application.submit' and a.state in('draft','returned') and (p_data->>'consent')::boolean then
    if exists(select 1 from eoh_stage_citizenship_private.documents x where x.application=a.id and (x.state='reserved' or (x.state='confirmed' and not eoh_stage_citizenship_private.object_present(x)))) then raise exception 'P06 unfinished file' using errcode='22023';end if;
    select coalesce(jsonb_agg(jsonb_build_object('id',x.id,'title',x.title,'bytes',x.bytes) order by x.id),'[]'::jsonb) into docs from eoh_stage_citizenship_private.documents x where x.application=a.id and x.state='confirmed';
    update eoh_stage_citizenship_private.applications set state='submitted',consent=true,review_note='',version=version+1 where id=a.id returning * into a;
    insert into eoh_stage_citizenship_private.submissions(application,actor,alias,language,reason,state,review_note,documents,version)
    values(a.id,a.actor,a.alias,a.language,a.reason,a.state,a.review_note,docs,a.version)
    on conflict(application) do update set alias=excluded.alias,language=excluded.language,reason=excluded.reason,state=excluded.state,review_note=excluded.review_note,documents=excluded.documents,version=excluded.version;
    visible:=true;
   elsif p_op='application.withdraw' and a.state in('draft','returned','submitted','approved') then
    update eoh_stage_citizenship_private.applications set state='withdrawn',consent=false,version=version+1 where id=a.id returning * into a;
    update eoh_stage_citizenship_private.submissions set state='withdrawn',version=a.version where application=a.id;
    visible:=found;
    update eoh_stage_citizenship_private.profiles set state='withdrawn',directory=false,version=version+1 where actor=me and state<>'withdrawn';
   else raise exception 'P06 transition' using errcode='22023';end if;
  end if;
  rid:=a.id;subject:=a.actor;ver:=a.version;st:=a.state;
 elsif p_op like 'profile.%' then
  select * into p from eoh_stage_citizenship_private.profiles where actor=p_id;
  if not found then raise exception 'P06 denied' using errcode='42501';end if;
  if p_op in('profile.suspend','profile.reactivate') then
   if rl<>'reviewer' or me=p.actor then raise exception 'P06 denied' using errcode='42501';end if;
   if p.version<>p_expected or not eoh_stage_citizenship_private.valid_text(p_data->>'note',300) or not ((p_op='profile.suspend' and p.state='active') or (p_op='profile.reactivate' and p.state='suspended')) then raise exception 'P06 stale/transition' using errcode='22023';end if;
   update eoh_stage_citizenship_private.profiles set state=case p_op when 'profile.suspend' then 'suspended' else 'active' end,directory=false,review_note=p_data->>'note',version=version+1 where actor=p.actor returning * into p;
   visible:=true;
  else
   if rl<>'applicant' or p.actor<>me or not eoh_stage_citizenship_private.member_active(me) then raise exception 'P06 denied' using errcode='42501';end if;
   if p.version<>p_expected then raise exception 'P06 stale' using errcode='22023';end if;
   if p_op='profile.save' then
    if jsonb_array_length(p_data->'interests')>4 or exists(select 1 from jsonb_array_elements(p_data->'interests') v where jsonb_typeof(v)<>'string' or v#>>'{}' not in('culture','education','media','community')) then raise exception 'P06 invalid interests' using errcode='22023';end if;
    select coalesce(array_agg(distinct x order by x),array[]::text[]) into ints from jsonb_array_elements_text(p_data->'interests') j(x);
    update eoh_stage_citizenship_private.profiles set alias=p_data->>'alias',language=p_data->>'language',interests=ints,version=version+1 where actor=me returning * into p;
   elsif p_op='profile.directory' then
    update eoh_stage_citizenship_private.profiles set directory=(p_data->>'visible')::boolean,version=version+1 where actor=me returning * into p;
   else raise exception 'P06 invalid' using errcode='22023';end if;
  end if;
  rid:=p.actor;subject:=p.actor;ver:=p.version;st:=p.state;
 elsif p_op='notice.create' then
  if rl<>'reviewer' then raise exception 'P06 denied' using errcode='42501';end if;
  if (select count(*) from eoh_stage_citizenship_private.notices)>=20 then raise exception 'P06 quota' using errcode='22023';end if;
  insert into eoh_stage_citizenship_private.notices(author,title,body,language) values(me,p_data->>'title',p_data->>'body',p_data->>'language') returning * into n;
  rid:=n.id;ver:=n.version;st:=n.state;visible:=true;
 elsif p_op like 'notice.%' then
  select * into n from eoh_stage_citizenship_private.notices where id=p_id;
  if not found or rl<>'reviewer' or n.author<>me then raise exception 'P06 denied' using errcode='42501';end if;
  if n.version<>p_expected or not ((p_op='notice.publish' and n.state='draft') or (p_op='notice.withdraw' and n.state='published')) then raise exception 'P06 stale/transition' using errcode='22023';end if;
  update eoh_stage_citizenship_private.notices set state=case p_op when 'notice.publish' then 'published' else 'withdrawn' end,version=version+1 where id=n.id returning * into n;
  rid:=n.id;ver:=n.version;st:=n.state;visible:=true;
 elsif p_op='doc.reserve' then
  select * into a from eoh_stage_citizenship_private.applications where id=p_id;
  if not found or rl<>'applicant' or a.actor<>me then raise exception 'P06 denied' using errcode='42501';end if;
  if a.version<>p_expected or a.state not in('draft','returned') then raise exception 'P06 stale/transition' using errcode='22023';end if;
  num:=(p_data->>'bytes')::numeric;
  if p_data->>'purpose'<>'profile-support' or num<>trunc(num) or num not between 8 and 524288 or (p_data->>'sha256')!~'^[0-9a-f]{64}$' then raise exception 'P06 invalid file' using errcode='22023';end if;
  if (select count(*) from eoh_stage_citizenship_private.documents where state<>'released')>=4 or (select count(*) from eoh_stage_citizenship_private.documents)>=12 then raise exception 'P06 document quota' using errcode='22023';end if;
  rid:=gen_random_uuid();
  insert into eoh_stage_citizenship_private.documents(id,application,owner,title,path,bytes,sha256) values(rid,a.id,me,p_data->>'title',me::text||'/'||a.id::text||'/'||rid::text||'.pdf',num::integer,p_data->>'sha256') returning * into d;
  subject:=me;ver:=d.version;st:=d.state;
 elsif p_op like 'doc.%' then
  select * into d from eoh_stage_citizenship_private.documents where id=p_id;
  if not found or rl<>'applicant' or d.owner<>me then raise exception 'P06 denied' using errcode='42501';end if;
  select * into a from eoh_stage_citizenship_private.applications where id=d.application;
  if d.version<>p_expected or a.actor<>me then raise exception 'P06 stale/transition' using errcode='22023';end if;
  if p_op='doc.confirm' and a.state in('draft','returned') and d.state='reserved' and d.expires_at>clock_timestamp() and d.sha256=p_data->>'sha256' and eoh_stage_citizenship_private.object_present(d) then
   update eoh_stage_citizenship_private.documents set state='confirmed',version=version+1 where id=d.id returning * into d;
  elsif p_op='doc.release' and d.state='reserved' and d.expires_at<=clock_timestamp() and not exists(select 1 from storage.objects where bucket_id='eoh-stage-citizenship-synthetic' and name=d.path) then
   update eoh_stage_citizenship_private.documents set state='released',version=version+1 where id=d.id returning * into d;
  elsif p_op='doc.withdraw' and a.state in('draft','returned') and d.state='confirmed' then
   update eoh_stage_citizenship_private.documents set state='withdrawn',version=version+1 where id=d.id returning * into d;
  else raise exception 'P06 transition/file not verified' using errcode='22023';end if;
  rid:=d.id;subject:=me;ver:=d.version;st:=d.state;
 else raise exception 'P06 invalid operation' using errcode='22023';end if;
 receipt:=jsonb_build_object('id',rid,'version',ver,'state',st,'op',p_op);
 insert into eoh_stage_citizenship_private.events(actor,subject,record_id,op,version,reviewer_visible) values(me,subject,rid,p_op,ver,visible);
 insert into eoh_stage_citizenship_private.requests(actor,request_id,op,target,expected,payload,receipt) values(me,p_request,p_op,p_id,p_expected,p_data,receipt);
 return receipt;
end$$;
revoke all on all functions in schema eoh_stage_citizenship_private from public,anon,authenticated,service_role;
grant execute on function eoh_stage_citizenship_private.snapshot(),eoh_stage_citizenship_private.change(text,uuid,integer,uuid,jsonb),eoh_stage_citizenship_private.can_upload(text,text),eoh_stage_citizenship_private.can_read_verification(text,text) to authenticated;
create function public.eoh_stage_citizenship_snapshot() returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_citizenship_private.snapshot()$$;
create function public.eoh_stage_citizenship_change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_citizenship_private.change(p_op,p_id,p_expected,p_request,p_data)$$;
revoke all on function public.eoh_stage_citizenship_snapshot(),public.eoh_stage_citizenship_change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.eoh_stage_citizenship_snapshot(),public.eoh_stage_citizenship_change(text,uuid,integer,uuid,jsonb) to authenticated;
commit;
