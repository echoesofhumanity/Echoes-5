-- P04 only: echoes-response-staging ymxpbkviadypsvahrqwt. No existing grants, data or buckets changed.
begin;
do $$ begin
 if exists(select 1 from pg_namespace where nspname='eoh_stage_projects_private') or exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and (c.relname like 'eoh_stage_project%' or c.relname='eoh_stage_public_projects')) or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_projects_%') or exists(select 1 from storage.buckets where id='eoh-stage-projects-synthetic') or exists(select 1 from pg_policies where schemaname='storage' and policyname like 'eoh_stage_projects_%') then raise exception 'P04 collision';end if;
 if (select relrowsecurity from pg_class where oid='storage.objects'::regclass) is not true then raise exception 'Storage RLS required';end if;
end $$;
create schema eoh_stage_projects_private;
revoke all on schema eoh_stage_projects_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_projects_private to authenticated;
create function eoh_stage_projects_private.valid_text(p jsonb,n integer,required boolean) returns boolean language sql immutable set search_path='' as $$
select coalesce(jsonb_typeof(p)='string' and char_length(p#>>'{}')<=n and (not required or (p#>>'{}') ~ '[^[:space:]]') and regexp_replace(p#>>'{}',E'[\n\r\t]','','g') !~ '[[:cntrl:]]',false)
$$;
create function eoh_stage_projects_private.valid_meta(p jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare b numeric;
begin
 if jsonb_typeof(p) is distinct from 'object' or not (p ?& array['id','kind','name','mime','bytes']) then return false;end if;
 if (select count(*) from jsonb_object_keys(p))<>5 or jsonb_typeof(p->'id') is distinct from 'string' or p->>'id' !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' or not eoh_stage_projects_private.valid_text(p->'name',180,true) or strpos(p->>'name','/')>0 or strpos(p->>'name',chr(92))>0 or jsonb_typeof(p->'bytes') is distinct from 'number' or not coalesce((p->>'kind'='cover' and p->>'mime' in ('image/png','image/jpeg','image/webp')) or (p->>'kind'='document' and p->>'mime'='application/pdf') or (p->>'kind'='video' and p->>'mime'='video/mp4'),false) then return false;end if;
 b:=(p->>'bytes')::numeric;return b=trunc(b) and b between 1 and 10485760;
end $$;
create function eoh_stage_projects_private.valid_content(p jsonb) returns boolean language plpgsql immutable set search_path='' as $$
declare t jsonb;k text;f jsonb;x jsonb;n integer;total bigint:=0;covers integer:=0;docs integer:=0;videos integer:=0;ids uuid[]:=array[]::uuid[];
begin
 if jsonb_typeof(p) is distinct from 'object' or octet_length(p::text)>300000 then return false;end if;
 if (select count(*) from jsonb_object_keys(p))<>4 or not(p ?& array['category','phase','translations','attachments']) or not coalesce(p->>'category' in ('protection','recovery','education','community','hope','creation'),false) or not coalesce(p->>'phase' in ('listen','connect','design','act','measure','completed','archived'),false) or jsonb_typeof(p->'translations') is distinct from 'object' or jsonb_typeof(p->'attachments') is distinct from 'array' then return false;end if;
 n:=(select count(*) from jsonb_object_keys(p->'translations'));if n<1 or n>9 or jsonb_array_length(p->'attachments')>7 then return false;end if;
 for k,t in select key,value from jsonb_each(p->'translations') loop
  if k not in ('en','tr','ru','de','es','fr','pt','zh','ar') or jsonb_typeof(t) is distinct from 'object' then return false;end if;
  if (select count(*) from jsonb_object_keys(t))<>4 or not(t ?& array['title','summary','team','result']) or not eoh_stage_projects_private.valid_text(t->'title',160,true) or not eoh_stage_projects_private.valid_text(t->'summary',3000,true) or not eoh_stage_projects_private.valid_text(t->'result',3000,p->>'phase' in ('completed','archived')) or jsonb_typeof(t->'team') is distinct from 'array' then return false;end if;
  if jsonb_array_length(t->'team')>12 or (select count(distinct value) from jsonb_array_elements(t->'team'))<>jsonb_array_length(t->'team') then return false;end if;
  for x in select value from jsonb_array_elements(t->'team') loop if not eoh_stage_projects_private.valid_text(x,120,true) then return false;end if;end loop;
 end loop;
 for f in select value from jsonb_array_elements(p->'attachments') loop
  if not eoh_stage_projects_private.valid_meta(f) then return false;end if;
  if (f->>'id')::uuid=any(ids) then return false;end if;
  ids:=array_append(ids,(f->>'id')::uuid);total:=total+(f->>'bytes')::bigint;
  if f->>'kind'='cover' then covers:=covers+1;elsif f->>'kind'='document' then docs:=docs+1;else videos:=videos+1;end if;
 end loop;return covers<=1 and docs<=4 and videos<=2 and total<=31457280;
end $$;
revoke all on function eoh_stage_projects_private.valid_text(jsonb,integer,boolean),eoh_stage_projects_private.valid_meta(jsonb),eoh_stage_projects_private.valid_content(jsonb) from public,anon,authenticated,service_role;
create table public.eoh_stage_projects_members(user_id uuid primary key,role text not null check(role in ('owner','reviewer')),active boolean not null default true,synthetic_only boolean not null default true check(synthetic_only));
create table public.eoh_stage_projects(project_id uuid primary key,owner_id uuid not null,synthetic_only boolean not null default true check(synthetic_only),created_at timestamptz not null default now());
create table public.eoh_stage_projects_revisions(id uuid primary key default gen_random_uuid(),project_id uuid not null references public.eoh_stage_projects(project_id),revision integer not null check(revision>0),version integer not null default 1 check(version>0),state text not null check(state in ('draft','submitted','returned','approved','published','withdrawn','superseded')),content jsonb not null check(eoh_stage_projects_private.valid_content(content)),note text not null default '' check(char_length(note)<=500),reviewer_id uuid,publisher_id uuid,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(project_id,revision),unique(project_id,id),check(state not in ('approved','published','withdrawn','superseded') or reviewer_id is not null),check(state not in ('published','withdrawn','superseded') or publisher_id is not null));
create unique index eoh_stage_projects_working on public.eoh_stage_projects_revisions(project_id) where state in ('draft','submitted','returned','approved');
create unique index eoh_stage_projects_live on public.eoh_stage_projects_revisions(project_id) where state='published';
create index eoh_stage_projects_owner on public.eoh_stage_projects(owner_id);
create table public.eoh_stage_projects_files(id uuid primary key,project_id uuid not null,revision_id uuid not null,owner_id uuid not null,meta jsonb not null check(eoh_stage_projects_private.valid_meta(meta)),path text unique not null,state text not null check(state in ('reserved','confirmed','released')),expires_at timestamptz not null,created_at timestamptz not null default now(),foreign key(project_id,revision_id) references public.eoh_stage_projects_revisions(project_id,id),check((meta->>'id')::uuid=id),check(path=owner_id::text||'/'||project_id::text||'/'||id::text));
create index eoh_stage_projects_files_revision on public.eoh_stage_projects_files(project_id,revision_id);
create index eoh_stage_projects_files_owner on public.eoh_stage_projects_files(owner_id);
create table public.eoh_stage_projects_events(event_id uuid primary key default gen_random_uuid(),project_id uuid not null,revision_id uuid not null,actor_id uuid not null,request_id uuid not null,action text not null check(action in ('create','save','submit','return','approve','publish','withdraw','revise','supersede')),resulting_version integer not null,previous_record jsonb,current_record jsonb not null,created_at timestamptz not null default now(),foreign key(project_id,revision_id) references public.eoh_stage_projects_revisions(project_id,id),unique(revision_id,resulting_version));
create index eoh_stage_projects_events_revision on public.eoh_stage_projects_events(project_id,revision_id);
create table eoh_stage_projects_private.requests(request_id uuid primary key,actor_id uuid not null,project_id uuid not null,action text not null,fingerprint text not null,result jsonb not null,created_at timestamptz not null default now());
create table public.eoh_stage_public_projects(project_id uuid not null references public.eoh_stage_projects(project_id),revision integer not null,state text not null check(state='published'),category text not null,phase text not null,language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),title text not null,summary text not null,team jsonb not null,result text not null,primary key(project_id,language));
create index eoh_stage_projects_public_language on public.eoh_stage_public_projects(language,project_id);
alter table public.eoh_stage_projects_members enable row level security;
alter table public.eoh_stage_projects enable row level security;
alter table public.eoh_stage_projects_revisions enable row level security;
alter table public.eoh_stage_projects_files enable row level security;
alter table public.eoh_stage_projects_events enable row level security;
alter table public.eoh_stage_public_projects enable row level security;
alter table eoh_stage_projects_private.requests enable row level security;
create policy p04_private_requests_deny on eoh_stage_projects_private.requests for select to authenticated using(false);
revoke all on public.eoh_stage_projects_members,public.eoh_stage_projects,public.eoh_stage_projects_revisions,public.eoh_stage_projects_files,public.eoh_stage_projects_events,public.eoh_stage_public_projects,eoh_stage_projects_private.requests from public,anon,authenticated,service_role;
grant select on public.eoh_stage_projects_members,public.eoh_stage_projects,public.eoh_stage_projects_revisions,public.eoh_stage_projects_files,public.eoh_stage_projects_events to authenticated;
grant select on public.eoh_stage_public_projects to anon,authenticated;
create policy p04_self_member on public.eoh_stage_projects_members for select to authenticated using(user_id=(select auth.uid()) and active and synthetic_only);
create policy p04_identity_read on public.eoh_stage_projects for select to authenticated using(synthetic_only and exists(select 1 from public.eoh_stage_projects_members m where m.active and m.synthetic_only and m.user_id=(select auth.uid()) and (m.role='reviewer' or (m.role='owner' and owner_id=m.user_id))));
create policy p04_revision_read on public.eoh_stage_projects_revisions for select to authenticated using(exists(select 1 from public.eoh_stage_projects p where p.project_id=eoh_stage_projects_revisions.project_id));
create policy p04_event_read on public.eoh_stage_projects_events for select to authenticated using(exists(select 1 from public.eoh_stage_projects_revisions r where r.id=revision_id and r.project_id=eoh_stage_projects_events.project_id));
create policy p04_file_read on public.eoh_stage_projects_files for select to authenticated using(exists(select 1 from public.eoh_stage_projects_members m where m.user_id=(select auth.uid()) and m.active and m.synthetic_only and ((m.role='owner' and owner_id=m.user_id) or (m.role='reviewer' and state='confirmed' and exists(select 1 from public.eoh_stage_projects_revisions r where r.project_id=eoh_stage_projects_files.project_id and r.state in ('submitted','approved','published','withdrawn','superseded','returned') and r.content->'attachments' @> jsonb_build_array(jsonb_build_object('id',eoh_stage_projects_files.id::text)))))));
create policy p04_public_read on public.eoh_stage_public_projects for select to anon,authenticated using(state='published');
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('eoh-stage-projects-synthetic','eoh-stage-projects-synthetic',false,10485760,array['image/png','image/jpeg','image/webp','application/pdf','video/mp4']);
create function eoh_stage_projects_private.can_upload(p_path text,p_owner text) returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();p uuid;
begin
 if u is null or p_owner is distinct from u::text then return false;end if;
 select project_id into p from public.eoh_stage_projects_files where path=p_path and owner_id=u;
 if not found then return false;end if;
 perform pg_advisory_xact_lock(hashtextextended('p04-project:'||p::text,0));
 return exists(select 1 from public.eoh_stage_projects_files f join public.eoh_stage_projects_revisions r on r.id=f.revision_id and r.project_id=f.project_id join public.eoh_stage_projects z on z.project_id=f.project_id join public.eoh_stage_projects_members m on m.user_id=f.owner_id where f.path=p_path and f.owner_id=u and z.owner_id=u and f.state='reserved' and f.expires_at>clock_timestamp() and r.state='draft' and m.role='owner' and m.active and m.synthetic_only);
end $$;
revoke all on function eoh_stage_projects_private.can_upload(text,text) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_projects_private.can_upload(text,text) to authenticated;
create policy eoh_stage_projects_upload on storage.objects for insert to authenticated with check(bucket_id='eoh-stage-projects-synthetic' and eoh_stage_projects_private.can_upload(name,owner_id));
create policy eoh_stage_projects_read on storage.objects for select to authenticated using(bucket_id='eoh-stage-projects-synthetic' and archived_at is null and not is_delete_marker and exists(select 1 from public.eoh_stage_projects_files f where f.path=objects.name and f.owner_id::text=objects.owner_id and f.state in ('reserved','confirmed')));
-- SQL never writes storage.objects. No anonymous raw media access, overwrite or delete.
create function eoh_stage_projects_private.object_meta_matches(p jsonb,f jsonb) returns boolean language sql immutable set search_path='' as $$select coalesce(jsonb_typeof(p)='object' and p->>'size'=f->>'bytes' and lower(p->>'mimetype')=f->>'mime',false)$$;
create function eoh_stage_projects_private.object_present(f public.eoh_stage_projects_files) returns boolean language sql stable set search_path='' as $$select exists(select 1 from storage.objects o where o.bucket_id='eoh-stage-projects-synthetic' and o.name=(f).path and o.owner_id=(f).owner_id::text and o.archived_at is null and not o.is_delete_marker and eoh_stage_projects_private.object_meta_matches(o.metadata,(f).meta))$$;
create function eoh_stage_projects_private.ensure_files(p_project uuid,p_owner uuid,p_content jsonb) returns void language plpgsql set search_path='' as $$
declare m jsonb;f public.eoh_stage_projects_files;
begin
 for m in select value from jsonb_array_elements(p_content->'attachments') loop
  select * into f from public.eoh_stage_projects_files where id=(m->>'id')::uuid and project_id=p_project and owner_id=p_owner and state='confirmed' and meta=m;
  if not found or not eoh_stage_projects_private.object_present(f) then raise exception 'Missing, foreign or unconfirmed attachment' using errcode='22023';end if;
 end loop;
end $$;
revoke all on function eoh_stage_projects_private.object_meta_matches(jsonb,jsonb),eoh_stage_projects_private.object_present(public.eoh_stage_projects_files),eoh_stage_projects_private.ensure_files(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
create function eoh_stage_projects_private.receipt(r public.eoh_stage_projects_revisions) returns jsonb language sql immutable set search_path='' as $$select jsonb_build_object('id',(r).id,'project_id',(r).project_id,'revision',(r).revision,'version',(r).version,'state',(r).state)$$;
revoke all on function eoh_stage_projects_private.receipt(public.eoh_stage_projects_revisions) from public,anon,authenticated,service_role;
create function eoh_stage_projects_private.change(p_action text,p_project uuid,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();role_name text;p public.eoh_stage_projects;r public.eoh_stage_projects_revisions;old public.eoh_stage_projects_revisions;sup public.eoh_stage_projects_revisions;f public.eoh_stage_projects_files;req eoh_stage_projects_private.requests;fp text;before_record jsonb;outcome jsonb;file_id uuid;meta_value jsonb;
begin
 if u is null or p_project is null or p_request is null or p_expected is null or p_action is null or p_data is null then raise exception 'Identity and request required' using errcode='42501';end if;
 select role into role_name from public.eoh_stage_projects_members where user_id=u and active and synthetic_only;
 if not found then raise exception 'P04 staging role required' using errcode='42501';end if;
 if p_action not in ('create','save','submit','return','approve','publish','withdraw','revise','reserve','confirm','release') or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>310000 then raise exception 'Invalid request' using errcode='22023';end if;
 fp:=encode(sha256(convert_to(jsonb_build_array(p_action,p_project,p_id,p_expected,p_data)::text,'UTF8')),'hex');
 perform pg_advisory_xact_lock(hashtextextended('p04-request:'||p_request::text,0));
 select * into req from eoh_stage_projects_private.requests where request_id=p_request;
 if found then if req.actor_id<>u or req.fingerprint<>fp then raise exception 'Replay conflict' using errcode='22023';end if;return req.result;end if;
 if p_action in ('create','reserve') then perform pg_advisory_xact_lock(hashtextextended('p04-global-quota',0));end if;
 perform pg_advisory_xact_lock(hashtextextended('p04-project:'||p_project::text,0));
 if p_action='create' then
  if role_name<>'owner' or p_id is not null or p_expected<>0 or (select count(*) from jsonb_object_keys(p_data))<>2 or p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' or not eoh_stage_projects_private.valid_content(p_data->'content') then raise exception 'Invalid synthetic project' using errcode='22023';end if;
  if jsonb_array_length(p_data->'content'->'attachments')<>0 or (select count(*) from public.eoh_stage_projects)>=100 then raise exception 'Create text-only draft first or project quota reached' using errcode='22023';end if;
  insert into public.eoh_stage_projects(project_id,owner_id) values(p_project,u);
  insert into public.eoh_stage_projects_revisions(project_id,revision,state,content) values(p_project,1,'draft',p_data->'content') returning * into r;
 else
  select * into p from public.eoh_stage_projects where project_id=p_project;
  if not found or not(p.synthetic_only and ((role_name='owner' and p.owner_id=u) or (role_name='reviewer' and p.owner_id<>u))) then raise exception 'Project access denied' using errcode='42501';end if;
  select * into r from public.eoh_stage_projects_revisions where id=p_id and project_id=p_project for update;
  if not found then raise exception 'Revision access denied' using errcode='42501';end if;
  if r.version<>p_expected then raise exception 'Stale revision version' using errcode='40001';end if;
  before_record:=to_jsonb(r);
  if p_action in ('reserve','confirm','release') then
   if role_name<>'owner' or p.owner_id<>u or (p_action<>'release' and r.state<>'draft') then raise exception 'Owner and draft required' using errcode='42501';end if;
   if p_action='reserve' then
    if (select count(*) from jsonb_object_keys(p_data))<>1 or not eoh_stage_projects_private.valid_meta(p_data->'meta') then raise exception 'Invalid file metadata' using errcode='22023';end if;
    meta_value:=p_data->'meta';file_id:=(meta_value->>'id')::uuid;
    if (select count(*) from public.eoh_stage_projects_files where state<>'released')>=10 or (select coalesce(sum((meta->>'bytes')::bigint),0) from public.eoh_stage_projects_files where state<>'released')+(meta_value->>'bytes')::bigint>62914560 then raise exception 'P04 storage quota reached' using errcode='22023';end if;
    insert into public.eoh_stage_projects_files(id,project_id,revision_id,owner_id,meta,path,state,expires_at) values(file_id,p_project,r.id,u,meta_value,u::text||'/'||p_project::text||'/'||file_id::text,'reserved',clock_timestamp()+interval '15 minutes') returning * into f;
   else
    if (select count(*) from jsonb_object_keys(p_data))<>1 or jsonb_typeof(p_data->'file_id') is distinct from 'string' then raise exception 'Invalid file request' using errcode='22023';end if;
    file_id:=(p_data->>'file_id')::uuid;
    select * into f from public.eoh_stage_projects_files where id=file_id and project_id=p_project and revision_id=r.id and owner_id=u for update;
    if not found or f.state<>'reserved' then raise exception 'File reservation denied' using errcode='42501';end if;
    if p_action='confirm' then
     if not eoh_stage_projects_private.object_present(f) then raise exception 'Storage object missing or metadata differs' using errcode='22023';end if;
     update public.eoh_stage_projects_files set state='confirmed' where id=f.id returning * into f;
    else
     if f.expires_at>clock_timestamp() or exists(select 1 from storage.objects where bucket_id='eoh-stage-projects-synthetic' and name=f.path) then raise exception 'Only expired empty reservation may be released' using errcode='22023';end if;
     update public.eoh_stage_projects_files set state='released' where id=f.id returning * into f;
    end if;
   end if;
   outcome:=jsonb_build_object('id',f.id,'project_id',f.project_id,'revision_id',f.revision_id,'owner_id',f.owner_id,'meta',f.meta,'path',f.path,'state',f.state,'expires_at',f.expires_at);
   insert into eoh_stage_projects_private.requests(request_id,actor_id,project_id,action,fingerprint,result) values(p_request,u,p_project,p_action,fp,outcome);return outcome;
  elsif p_action='save' then
   if role_name<>'owner' or p.owner_id<>u or r.state not in ('draft','returned') or (select count(*) from jsonb_object_keys(p_data))<>1 or not eoh_stage_projects_private.valid_content(p_data->'content') then raise exception 'Invalid draft save' using errcode='42501';end if;
   perform eoh_stage_projects_private.ensure_files(p_project,p.owner_id,p_data->'content');
   update public.eoh_stage_projects_revisions set content=p_data->'content',state='draft',note='',reviewer_id=null,publisher_id=null,version=version+1,updated_at=now() where id=r.id returning * into r;
  elsif p_action='return' then
   if role_name<>'reviewer' or r.state not in ('submitted','approved') or (select count(*) from jsonb_object_keys(p_data))<>1 or not eoh_stage_projects_private.valid_text(p_data->'note',500,true) then raise exception 'Independent reviewer and note required' using errcode='42501';end if;
   update public.eoh_stage_projects_revisions set state='returned',note=p_data->>'note',reviewer_id=null,publisher_id=null,version=version+1,updated_at=now() where id=r.id returning * into r;
  else
   if p_data<>'{}'::jsonb then raise exception 'Unexpected transition data' using errcode='22023';end if;
   if p_action='submit' and role_name='owner' and r.state in ('draft','returned') then
    perform eoh_stage_projects_private.ensure_files(p_project,p.owner_id,r.content);
    update public.eoh_stage_projects_revisions set state='submitted',note='',reviewer_id=null,publisher_id=null,version=version+1,updated_at=now() where id=r.id returning * into r;
   elsif p_action='approve' and role_name='reviewer' and r.state='submitted' then
    perform eoh_stage_projects_private.ensure_files(p_project,p.owner_id,r.content);
    update public.eoh_stage_projects_revisions set state='approved',reviewer_id=u,version=version+1,updated_at=now() where id=r.id returning * into r;
   elsif p_action='publish' and role_name='reviewer' and r.state='approved' and r.reviewer_id<>p.owner_id then
    perform eoh_stage_projects_private.ensure_files(p_project,p.owner_id,r.content);
    select * into old from public.eoh_stage_projects_revisions where project_id=p_project and state='published' for update;
    if found then
     update public.eoh_stage_projects_revisions set state='superseded',version=version+1,updated_at=now() where id=old.id returning * into sup;
     insert into public.eoh_stage_projects_events(project_id,revision_id,actor_id,request_id,action,resulting_version,previous_record,current_record) values(p_project,old.id,u,p_request,'supersede',sup.version,to_jsonb(old),to_jsonb(sup));
    end if;
    update public.eoh_stage_projects_revisions set state='published',publisher_id=u,version=version+1,updated_at=now() where id=r.id returning * into r;
    delete from public.eoh_stage_public_projects where project_id=p_project;
    insert into public.eoh_stage_public_projects(project_id,revision,state,category,phase,language,title,summary,team,result)
    select p_project,r.revision,'published',r.content->>'category',r.content->>'phase',t.key,t.value->>'title',t.value->>'summary',t.value->'team',t.value->>'result' from jsonb_each(r.content->'translations') t;
   elsif p_action='withdraw' and role_name='reviewer' and r.state='published' then
    update public.eoh_stage_projects_revisions set state='withdrawn',version=version+1,updated_at=now() where id=r.id returning * into r;
    delete from public.eoh_stage_public_projects where project_id=p_project;
   elsif p_action='revise' and role_name='owner' and r.state in ('published','withdrawn') and not exists(select 1 from public.eoh_stage_projects_revisions q where q.project_id=p_project and (q.revision>r.revision or q.state in ('draft','submitted','returned','approved'))) then
    insert into public.eoh_stage_projects_revisions(project_id,revision,state,content) values(p_project,r.revision+1,'draft',r.content) returning * into r;before_record:=null;
   else raise exception 'Invalid transition or independent actor required' using errcode='42501';end if;
  end if;
 end if;
 outcome:=eoh_stage_projects_private.receipt(r);
 insert into public.eoh_stage_projects_events(project_id,revision_id,actor_id,request_id,action,resulting_version,previous_record,current_record) values(p_project,r.id,u,p_request,p_action,r.version,before_record,to_jsonb(r));
 insert into eoh_stage_projects_private.requests(request_id,actor_id,project_id,action,fingerprint,result) values(p_request,u,p_project,p_action,fp,outcome);return outcome;
end $$;
revoke all on function eoh_stage_projects_private.change(text,uuid,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_projects_private.change(text,uuid,uuid,integer,uuid,jsonb) to authenticated;
create function public.eoh_stage_projects_change(p_action text,p_project uuid,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_projects_private.change(p_action,p_project,p_id,p_expected,p_request,p_data)$$;
revoke all on function public.eoh_stage_projects_change(text,uuid,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.eoh_stage_projects_change(text,uuid,uuid,integer,uuid,jsonb) to authenticated;
commit;
