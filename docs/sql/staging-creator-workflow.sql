-- Isolated staging only; three public RPCs with three private implementations.
-- No existing security configuration, users, buckets or files are modified.
begin;
set local echoes.staging_confirmation='ymxpbkviadypsvahrqwt';
do $$ begin
 if current_setting('echoes.staging_confirmation',true)<>'ymxpbkviadypsvahrqwt' then raise exception 'Staging acknowledgement required'; end if;
 if exists(select 1 from pg_namespace where nspname='eoh_stage_creator_private') or exists(select 1 from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname like 'eoh_stage_creator_%') or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in ('eoh_stage_creator_save','eoh_stage_creator_review','eoh_stage_creator_publish')) then raise exception 'Existing staging object; refusing replacement'; end if;
end; $$;
create schema eoh_stage_creator_private;
revoke all on schema eoh_stage_creator_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_creator_private to authenticated;
create table public.eoh_stage_creator_editors(user_id uuid primary key,active boolean not null default false,can_submit boolean not null default false,synthetic_only boolean not null default true check(synthetic_only));
create table public.eoh_stage_creator_submissions(
 id uuid primary key,creator_id uuid not null,title text not null check(length(btrim(title)) between 1 and 500),summary text not null default '' check(length(summary)<=10000),body text not null check(length(body) between 1 and 200000),language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 status text not null default 'submitted' check(status in ('submitted','in_review','revision_requested','approved','rejected','published','archived')),version integer not null default 1 check(version>0),content_id uuid not null unique default gen_random_uuid(),synthetic_only boolean not null default true check(synthetic_only),created_at timestamptz not null default now(),updated_at timestamptz not null default now());
create table public.eoh_stage_creator_files(id uuid primary key,submission_id uuid not null references public.eoh_stage_creator_submissions(id),creator_id uuid not null,path text not null unique,mime_type text not null check(mime_type in ('text/plain','application/pdf','image/png','image/jpeg','image/webp','audio/mpeg','audio/wav','video/mp4','video/webm')),size_bytes bigint not null check(size_bytes between 1 and 52428800),state text not null default 'reserved' check(state in ('reserved','uploaded')),created_at timestamptz not null default now());
create table public.eoh_stage_creator_events(id uuid primary key default gen_random_uuid(),request_id uuid not null unique,actor_id uuid not null,submission_id uuid not null references public.eoh_stage_creator_submissions(id),action text not null,fingerprint text not null,result jsonb not null,created_at timestamptz not null default now());
create table public.eoh_stage_creator_revisions(id uuid primary key default gen_random_uuid(),submission_id uuid not null references public.eoh_stage_creator_submissions(id),actor_id uuid not null,previous_body text not null,revised_body text not null,created_at timestamptz not null default now());
revoke all on public.eoh_stage_creator_editors,public.eoh_stage_creator_submissions,public.eoh_stage_creator_files,public.eoh_stage_creator_events,public.eoh_stage_creator_revisions from public,anon,authenticated,service_role;
alter table public.eoh_stage_creator_editors enable row level security;
alter table public.eoh_stage_creator_submissions enable row level security;
alter table public.eoh_stage_creator_files enable row level security;
alter table public.eoh_stage_creator_events enable row level security;
alter table public.eoh_stage_creator_revisions enable row level security;
create policy stage_editor_self on public.eoh_stage_creator_editors for select to authenticated using(user_id=(select auth.uid()));
create policy stage_submission_reader on public.eoh_stage_creator_submissions for select to authenticated using(creator_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors where user_id=(select auth.uid()) and active));
create policy stage_file_reader on public.eoh_stage_creator_files for select to authenticated using(creator_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors where user_id=(select auth.uid()) and active));
create policy stage_event_reader on public.eoh_stage_creator_events for select to authenticated using(actor_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors where user_id=(select auth.uid()) and active));
create policy stage_revision_reader on public.eoh_stage_creator_revisions for select to authenticated using(actor_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors where user_id=(select auth.uid()) and active));
grant select on public.eoh_stage_creator_editors,public.eoh_stage_creator_submissions,public.eoh_stage_creator_files,public.eoh_stage_creator_events,public.eoh_stage_creator_revisions to authenticated;

create function eoh_stage_creator_private.save(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s public.eoh_stage_creator_submissions; e public.eoh_stage_creator_events; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex'); f uuid;
begin
 if u is null or p_request is null or p_id is null or not exists(select 1 from public.eoh_stage_creator_editors where user_id=u and can_submit and synthetic_only) then raise exception 'Authenticated identity and request IDs required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_creator_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Idempotency conflict'; end if; return e.result; end if;
 if p_action='submit' then
  if p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' then raise exception 'Synthetic acknowledgement required'; end if;
  insert into public.eoh_stage_creator_submissions(id,creator_id,title,summary,body,language) values(p_id,u,p_data->>'title',coalesce(p_data->>'summary',''),p_data->>'body',p_data->>'language') returning * into s;
 else
  select * into s from public.eoh_stage_creator_submissions where id=p_id for update;
  if not found or s.creator_id<>u then raise exception 'Own submission required' using errcode='42501'; end if;
  if s.version is distinct from p_expected then raise exception 'Stale submission version' using errcode='40001'; end if;
  if p_action='revise' then
   if s.status<>'revision_requested' then raise exception 'Revision not requested'; end if;
   insert into public.eoh_stage_creator_revisions(submission_id,actor_id,previous_body,revised_body) values(s.id,u,s.body,p_data->>'body');
   update public.eoh_stage_creator_submissions set body=p_data->>'body',status='submitted',version=version+1,updated_at=now() where id=s.id returning * into s;
  elsif p_action='reserve_file' then
   if s.status not in ('submitted','revision_requested') then raise exception 'Submission is not open for files'; end if;
   if exists(select 1 from public.eoh_stage_creator_files where submission_id=s.id) then raise exception 'File already reserved; resume existing intent'; end if;
   f:=gen_random_uuid();
   if (p_data->>'size_bytes')::bigint>(case when p_data->>'mime_type' like 'video/%' then 52428800 when p_data->>'mime_type' like 'audio/%' then 26214400 else 10485760 end) then raise exception 'File too large'; end if;
   insert into public.eoh_stage_creator_files(id,submission_id,creator_id,path,mime_type,size_bytes) values(f,s.id,u,u::text||'/'||s.id::text||'/'||f::text,p_data->>'mime_type',(p_data->>'size_bytes')::bigint);
  elsif p_action='confirm_file' then
   if s.status not in ('submitted','revision_requested') then raise exception 'Submission is not open for files'; end if;
   if not exists(select 1 from public.eoh_stage_creator_files cf join storage.objects o on o.bucket_id='eoh-stage-creator-synthetic' and o.name=cf.path where cf.submission_id=s.id and cf.creator_id=u and (o.metadata->>'size')::bigint=cf.size_bytes and o.metadata->>'mimetype'=cf.mime_type) then raise exception 'Uploaded object metadata not verified'; end if;
   update public.eoh_stage_creator_files set state='uploaded' where submission_id=s.id and creator_id=u;
  else raise exception 'Unsupported creator action'; end if;
 end if;
 result:=jsonb_build_object('id',s.id,'status',s.status,'version',s.version,'file_id',f);
 insert into public.eoh_stage_creator_events(request_id,actor_id,submission_id,action,fingerprint,result) values(p_request,u,s.id,p_action,fp,result);
 return result;
end; $$;
create function eoh_stage_creator_private.review(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s public.eoh_stage_creator_submissions; e public.eoh_stage_creator_events; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex');
begin
 if u is null or p_request is null or not exists(select 1 from public.eoh_stage_creator_editors where user_id=u and active and synthetic_only) then raise exception 'Active synthetic editor required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_creator_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Idempotency conflict'; end if; return e.result; end if;
 select * into s from public.eoh_stage_creator_submissions where id=p_id for update;
 if not found or s.creator_id=u then raise exception 'Independent review required' using errcode='42501'; end if;
 if s.version is distinct from p_expected then raise exception 'Stale submission version' using errcode='40001'; end if;
 if not ((s.status='submitted' and p_action='in_review') or (s.status='in_review' and p_action in ('revision_requested','approved','rejected'))) then raise exception 'Invalid review transition'; end if;
 if p_action='approved' and exists(select 1 from public.eoh_stage_creator_files where submission_id=s.id and state<>'uploaded') then raise exception 'Unverified file prevents approval'; end if;
 update public.eoh_stage_creator_submissions set status=p_action,version=version+1,updated_at=now() where id=s.id returning * into s;
 result:=jsonb_build_object('id',s.id,'status',s.status,'version',s.version);
 insert into public.eoh_stage_creator_events(request_id,actor_id,submission_id,action,fingerprint,result) values(p_request,u,s.id,p_action,fp,result);
 return result;
end; $$;
create function eoh_stage_creator_private.publish(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); s public.eoh_stage_creator_submissions; e public.eoh_stage_creator_events; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex');
begin
 if u is null or p_request is null or not exists(select 1 from public.eoh_stage_creator_editors where user_id=u and active and synthetic_only) then raise exception 'Active synthetic editor required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_creator_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Idempotency conflict'; end if; return e.result; end if;
 select * into s from public.eoh_stage_creator_submissions where id=p_id for update;
 if not found or s.creator_id=u then raise exception 'Independent publisher required' using errcode='42501'; end if;
 if s.version is distinct from p_expected then raise exception 'Stale submission version' using errcode='40001'; end if;
 if p_action='publish' and s.status='approved' then
  insert into public.content_items(id,title,summary,body,type,status,language,review_approved,published_at,synthetic_only) values(s.content_id,s.title,s.summary,s.body,'story','published',s.language,true,now(),true);
  update public.eoh_stage_creator_submissions set status='published',version=version+1,updated_at=now() where id=s.id returning * into s;
 elsif p_action='withdraw' and s.status='published' then
  update public.content_items set status='archived',published_at=null,updated_at=now() where id=s.content_id and synthetic_only and status='published';
  if not found then raise exception 'Linked publication mismatch'; end if;
  update public.eoh_stage_creator_submissions set status='archived',version=version+1,updated_at=now() where id=s.id returning * into s;
 else raise exception 'Reviewed publication transition required'; end if;
 result:=jsonb_build_object('id',s.id,'status',s.status,'version',s.version,'content_id',s.content_id);
 insert into public.eoh_stage_creator_events(request_id,actor_id,submission_id,action,fingerprint,result) values(p_request,u,s.id,p_action,fp,result);
 return result;
end; $$;
revoke all on function eoh_stage_creator_private.save(text,uuid,integer,uuid,jsonb),eoh_stage_creator_private.review(text,uuid,integer,uuid,jsonb),eoh_stage_creator_private.publish(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_creator_private.save(text,uuid,integer,uuid,jsonb),eoh_stage_creator_private.review(text,uuid,integer,uuid,jsonb),eoh_stage_creator_private.publish(text,uuid,integer,uuid,jsonb) to authenticated;
create function public.eoh_stage_creator_save(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_creator_private.save(p_action,p_id,p_expected,p_request,p_data)$$;
create function public.eoh_stage_creator_review(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_creator_private.review(p_action,p_id,p_expected,p_request,p_data)$$;
create function public.eoh_stage_creator_publish(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_creator_private.publish(p_action,p_id,p_expected,p_request,p_data)$$;
revoke all on function public.eoh_stage_creator_save(text,uuid,integer,uuid,jsonb),public.eoh_stage_creator_review(text,uuid,integer,uuid,jsonb),public.eoh_stage_creator_publish(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.eoh_stage_creator_save(text,uuid,integer,uuid,jsonb),public.eoh_stage_creator_review(text,uuid,integer,uuid,jsonb),public.eoh_stage_creator_publish(text,uuid,integer,uuid,jsonb) to authenticated;
create index stage_creator_files_submission_idx on public.eoh_stage_creator_files(submission_id);
create index stage_creator_events_submission_idx on public.eoh_stage_creator_events(submission_id);
create index stage_creator_revisions_submission_idx on public.eoh_stage_creator_revisions(submission_id);
commit;
