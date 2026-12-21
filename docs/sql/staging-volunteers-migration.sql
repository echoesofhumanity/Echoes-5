-- P05 ONLY, echoes-response-staging ymxpbkviadypsvahrqwt. No existing object modified.
begin;
do $$begin
 if exists(select 1 from pg_namespace where nspname='eoh_stage_volunteers_private')
 or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_volunteers_%')
 or exists(select 1 from storage.buckets where id='eoh-stage-volunteers-synthetic')
 or exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'eoh_stage_volunteers_%')
 then raise exception 'P05 collision';end if;
 if (select relrowsecurity from pg_class where oid='storage.objects'::regclass) is not true then raise exception 'Storage RLS required';end if;
end$$;
create schema eoh_stage_volunteers_private;
revoke all on schema eoh_stage_volunteers_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_volunteers_private to authenticated;
create function eoh_stage_volunteers_private.valid_text(p text,n integer) returns boolean language sql immutable set search_path='' as $$
 select coalesce(char_length(p) between 1 and n and p~'[^[:space:]]' and regexp_replace(p,E'[\n\r\t]','','g') !~ '[[:cntrl:]]',false)
$$;
create table eoh_stage_volunteers_private.roles(
 user_id uuid primary key, role text not null check(role in ('applicant','coordinator','lead')), active boolean not null default true,
 synthetic_only boolean not null default true check(synthetic_only)
);
create table eoh_stage_volunteers_private.clusters(
 id uuid primary key default gen_random_uuid(), title text not null check(eoh_stage_volunteers_private.valid_text(title,100)),
 area text not null check(area in ('community','education','media','technology','research','translation')),
 lead uuid not null references eoh_stage_volunteers_private.roles(user_id), state text not null default 'active' check(state in ('active','archived')),
 version integer not null default 1 check(version>0), created_at timestamptz not null default now()
);
create index p05_clusters_lead on eoh_stage_volunteers_private.clusters(lead);
create table eoh_stage_volunteers_private.applications(
 id uuid primary key default gen_random_uuid(), actor uuid not null references eoh_stage_volunteers_private.roles(user_id),
 cluster uuid not null references eoh_stage_volunteers_private.clusters(id), state text not null default 'draft' check(state in ('draft','submitted','returned','approved','rejected','withdrawn')),
 alias text not null check(eoh_stage_volunteers_private.valid_text(alias,60)), language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 skills text not null check(eoh_stage_volunteers_private.valid_text(skills,500)), availability text not null check(eoh_stage_volunteers_private.valid_text(availability,180)),
 consent boolean not null default false, review_note text not null default '' check(char_length(review_note)<=500), version integer not null default 1 check(version>0),
 created_at timestamptz not null default now()
);
create index p05_app_actor on eoh_stage_volunteers_private.applications(actor);
create index p05_app_cluster on eoh_stage_volunteers_private.applications(cluster);
create unique index p05_app_one_open on eoh_stage_volunteers_private.applications(actor,cluster) where state not in ('rejected','withdrawn');
create table eoh_stage_volunteers_private.memberships(
 id uuid primary key default gen_random_uuid(), actor uuid not null references eoh_stage_volunteers_private.roles(user_id),
 cluster uuid not null references eoh_stage_volunteers_private.clusters(id), application uuid not null unique references eoh_stage_volunteers_private.applications(id),
 state text not null default 'orientation' check(state in ('orientation','active','revoked')),
 version integer not null default 1 check(version>0), unique(actor,cluster)
);
create index p05_members_cluster on eoh_stage_volunteers_private.memberships(cluster);
create table eoh_stage_volunteers_private.tasks(
 id uuid primary key default gen_random_uuid(), cluster uuid not null references eoh_stage_volunteers_private.clusters(id),
 assignee uuid not null references eoh_stage_volunteers_private.roles(user_id), title text not null check(eoh_stage_volunteers_private.valid_text(title,120)),
 description text not null check(eoh_stage_volunteers_private.valid_text(description,800)), area text not null check(area in ('community','education','media','technology','research','translation')),
 state text not null default 'assigned' check(state in ('assigned','in_progress','review','done','cancelled')),
 feedback text not null default '' check(char_length(feedback)<=500), review_note text not null default '' check(char_length(review_note)<=500),
 version integer not null default 1 check(version>0)
);
create index p05_task_cluster on eoh_stage_volunteers_private.tasks(cluster);
create index p05_task_assignee on eoh_stage_volunteers_private.tasks(assignee);
create table eoh_stage_volunteers_private.notices(
 id uuid primary key default gen_random_uuid(), cluster uuid not null references eoh_stage_volunteers_private.clusters(id),
 title text not null check(eoh_stage_volunteers_private.valid_text(title,120)), body text not null check(eoh_stage_volunteers_private.valid_text(body,1000)),
 language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 state text not null default 'draft' check(state in ('draft','published','withdrawn')), version integer not null default 1 check(version>0)
);
create index p05_notice_cluster on eoh_stage_volunteers_private.notices(cluster);
create table eoh_stage_volunteers_private.documents(
 id uuid primary key default gen_random_uuid(), cluster uuid not null references eoh_stage_volunteers_private.clusters(id),
 uploader uuid not null references eoh_stage_volunteers_private.roles(user_id), title text not null check(eoh_stage_volunteers_private.valid_text(title,120)),
 language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 path text not null unique, bytes integer not null check(bytes between 8 and 524288),
 sha256 text not null check(sha256~'^[0-9a-f]{64}$'), state text not null default 'reserved' check(state in ('reserved','confirmed','published','withdrawn','released')),
 expires_at timestamptz not null default(clock_timestamp()+interval '20 minutes'), version integer not null default 1 check(version>0)
);
create index p05_doc_cluster on eoh_stage_volunteers_private.documents(cluster);
create index p05_doc_uploader on eoh_stage_volunteers_private.documents(uploader);
create table eoh_stage_volunteers_private.events(
 id uuid primary key default gen_random_uuid(), actor uuid not null references eoh_stage_volunteers_private.roles(user_id),
 cluster uuid not null references eoh_stage_volunteers_private.clusters(id), operation text not null, record_id uuid not null,
 version integer not null, happened_at timestamptz not null default clock_timestamp()
);
create index p05_events_actor on eoh_stage_volunteers_private.events(actor);
create index p05_events_cluster on eoh_stage_volunteers_private.events(cluster);
create table eoh_stage_volunteers_private.requests(
 actor uuid not null references eoh_stage_volunteers_private.roles(user_id), request_id uuid not null,
 op text not null, target uuid, expected integer, payload jsonb not null, receipt jsonb not null,
 primary key(actor,request_id)
);
do $$declare t text;begin
 foreach t in array array['roles','clusters','applications','memberships','tasks','notices','documents','events','requests'] loop
 execute format('alter table eoh_stage_volunteers_private.%I enable row level security',t);
 execute format('revoke all on eoh_stage_volunteers_private.%I from public,anon,authenticated,service_role',t);
 execute format('create policy p05_default_deny on eoh_stage_volunteers_private.%I for all to public using (false) with check (false)',t);
 end loop;
end$$;

create function eoh_stage_volunteers_private.actor_role() returns text
language sql stable security definer set search_path='' as $$
 select role from eoh_stage_volunteers_private.roles where user_id=(select auth.uid()) and active and synthetic_only
$$;
create function eoh_stage_volunteers_private.manages(c uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select coalesce(eoh_stage_volunteers_private.actor_role()='coordinator' or
 (eoh_stage_volunteers_private.actor_role()='lead' and exists(select 1 from eoh_stage_volunteers_private.clusters where id=c and lead=(select auth.uid()) and state='active')),false)
$$;
create function eoh_stage_volunteers_private.member_active(c uuid,a uuid) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from eoh_stage_volunteers_private.memberships m join eoh_stage_volunteers_private.roles r on r.user_id=m.actor join eoh_stage_volunteers_private.clusters cl on cl.id=m.cluster
 where m.cluster=c and m.actor=a and m.state='active' and r.active and r.synthetic_only and r.role='applicant' and cl.state='active')
$$;
create function eoh_stage_volunteers_private.snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); role_name text:=eoh_stage_volunteers_private.actor_role(); result jsonb;
begin
 if me is null or role_name is null then raise exception 'P05 denied' using errcode='42501';end if;
 select jsonb_build_object(
 'actor',me,'role',role_name,
 'leads',case when role_name='coordinator' then coalesce((select jsonb_agg(user_id order by user_id) from eoh_stage_volunteers_private.roles where role='lead' and active and synthetic_only),'[]'::jsonb) else '[]'::jsonb end,
 'clusters',coalesce((select jsonb_agg(case when eoh_stage_volunteers_private.manages(c.id) then to_jsonb(c) else to_jsonb(c)-'lead' end order by c.created_at,c.id) from eoh_stage_volunteers_private.clusters c where c.state='active' or role_name='coordinator'),'[]'::jsonb),
 'applications',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at,a.id) from eoh_stage_volunteers_private.applications a where a.actor=me or (a.state<>'draft' and eoh_stage_volunteers_private.manages(a.cluster))),'[]'::jsonb),
 'members',coalesce((select jsonb_agg(to_jsonb(m) order by m.id) from eoh_stage_volunteers_private.memberships m where m.actor=me or eoh_stage_volunteers_private.manages(m.cluster)),'[]'::jsonb),
 'tasks',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from eoh_stage_volunteers_private.tasks t where eoh_stage_volunteers_private.manages(t.cluster) or (t.assignee=me and eoh_stage_volunteers_private.member_active(t.cluster,me))),'[]'::jsonb),
 'notices',coalesce((select jsonb_agg(to_jsonb(n) order by n.id) from eoh_stage_volunteers_private.notices n where eoh_stage_volunteers_private.manages(n.cluster) or (n.state='published' and eoh_stage_volunteers_private.member_active(n.cluster,me))),'[]'::jsonb),
 'docs',coalesce((select jsonb_agg(case when eoh_stage_volunteers_private.manages(d.cluster) then to_jsonb(d) else to_jsonb(d)-'path'-'uploader'-'sha256'-'expires_at' end order by d.id) from eoh_stage_volunteers_private.documents d where eoh_stage_volunteers_private.manages(d.cluster) or (d.state='published' and eoh_stage_volunteers_private.member_active(d.cluster,me))),'[]'::jsonb),
 'events',coalesce((select jsonb_agg(to_jsonb(e) order by e.happened_at,e.id) from eoh_stage_volunteers_private.events e where e.actor=me or (eoh_stage_volunteers_private.manages(e.cluster) and not exists(select 1 from eoh_stage_volunteers_private.applications a where a.id=e.record_id and a.state='draft'))),'[]'::jsonb)
 ) into result;
 return result;
end$$;

-- Four physical slots at bucket max 512 KiB each: hard maximum 2 MiB.
-- A slot only releases after expiry AND no object; all mutation/insert checks serialize.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('eoh-stage-volunteers-synthetic','eoh-stage-volunteers-synthetic',false,524288,array['application/pdf']);
create function eoh_stage_volunteers_private.can_upload(p_path text,p_owner text) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_owner is distinct from auth.uid()::text then return false;end if;
 perform pg_advisory_xact_lock(2026122005);
 return exists(select 1 from eoh_stage_volunteers_private.documents d join eoh_stage_volunteers_private.clusters c on c.id=d.cluster
 where d.path=p_path and d.uploader=auth.uid() and d.state='reserved' and d.expires_at>clock_timestamp() and c.state='active' and eoh_stage_volunteers_private.manages(c.id))
 and not exists(select 1 from storage.objects where bucket_id='eoh-stage-volunteers-synthetic' and name=p_path);
end$$;
-- Only the reserving manager can read bytes for verification while reserved/confirmed.
-- No team/anonymous binary access until an authenticated proxy can enforce revocation
-- even where pre-issued signed URLs would otherwise survive it. No UPDATE/DELETE.
create function eoh_stage_volunteers_private.can_read_verification(p_path text,p_owner text) returns boolean
language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and p_owner=auth.uid()::text and exists(select 1 from eoh_stage_volunteers_private.documents d join eoh_stage_volunteers_private.clusters c on c.id=d.cluster
 where d.path=p_path and d.uploader=auth.uid() and d.state in ('reserved','confirmed') and c.state='active' and eoh_stage_volunteers_private.manages(c.id))
$$;
create policy eoh_stage_volunteers_upload on storage.objects for insert to authenticated
 with check(bucket_id='eoh-stage-volunteers-synthetic' and archived_at is null and not is_delete_marker and eoh_stage_volunteers_private.can_upload(name,owner_id));
create policy eoh_stage_volunteers_verify on storage.objects for select to authenticated
 using(bucket_id='eoh-stage-volunteers-synthetic' and archived_at is null and not is_delete_marker and eoh_stage_volunteers_private.can_read_verification(name,owner_id));
create function eoh_stage_volunteers_private.object_present(d eoh_stage_volunteers_private.documents) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from storage.objects o where o.bucket_id='eoh-stage-volunteers-synthetic' and o.name=(d).path
 and o.owner_id=(d).uploader::text and o.archived_at is null and not o.is_delete_marker
 and o.metadata->>'size'=(d).bytes::text and o.metadata->>'mimetype'='application/pdf')
$$;

create function eoh_stage_volunteers_private.change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); role_name text:=eoh_stage_volunteers_private.actor_role(); prior eoh_stage_volunteers_private.requests;
 c eoh_stage_volunteers_private.clusters; a eoh_stage_volunteers_private.applications; m eoh_stage_volunteers_private.memberships;
 t eoh_stage_volunteers_private.tasks; n eoh_stage_volunteers_private.notices; d eoh_stage_volunteers_private.documents;
 rid uuid; cid uuid; ver integer; st text; res jsonb; who uuid; num numeric; keys text[]; allowed text[];
begin
 if me is null or role_name is null then raise exception 'P05 denied' using errcode='42501';end if;
 if p_request is null or p_op is null or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>6000 then raise exception 'P05 invalid' using errcode='22023';end if;
 perform pg_advisory_xact_lock(2026122005);
 -- Re-evaluate after lock so a deactivated identity cannot mutate.
 role_name:=eoh_stage_volunteers_private.actor_role();
 if role_name is null then raise exception 'P05 denied' using errcode='42501';end if;
 select * into prior from eoh_stage_volunteers_private.requests where actor=me and request_id=p_request;
 if found then
  if prior.op is distinct from p_op or prior.target is distinct from p_id or prior.expected is distinct from p_expected or prior.payload is distinct from p_data then raise exception 'P05 replay mismatch' using errcode='22023';end if;
  return prior.receipt;
 end if;
 if (select count(*) from eoh_stage_volunteers_private.requests)>=300 then raise exception 'P05 request quota' using errcode='22023';end if;
 allowed:=case p_op
 when 'cluster.create' then array['title','area','lead']
 when 'application.create' then array['alias','language','skills','availability','consent']
 when 'application.save' then array['alias','language','skills','availability','consent']
 when 'application.return' then array['note'] when 'application.reject' then array['note'] when 'application.approve' then array['note']
 when 'member.activate' then array['orientation']
 when 'task.create' then array['assignee','title','description','area']
 when 'task.finish' then array['note'] when 'task.return' then array['note'] when 'task.accept' then array['note']
 when 'notice.create' then array['title','body','language']
 when 'doc.reserve' then array['title','language','bytes','sha256']
 when 'doc.confirm' then array['sha256']
 when 'cluster.archive' then array[]::text[] when 'application.submit' then array[]::text[] when 'application.withdraw' then array[]::text[]
 when 'member.revoke' then array[]::text[] when 'task.start' then array[]::text[] when 'task.cancel' then array[]::text[]
 when 'notice.publish' then array[]::text[] when 'notice.withdraw' then array[]::text[]
 when 'doc.publish' then array[]::text[] when 'doc.withdraw' then array[]::text[] when 'doc.release' then array[]::text[]
 else null end;
 if allowed is null then raise exception 'P05 operation invalid' using errcode='22023';end if;
 select coalesce(array_agg(key order by key),array[]::text[]) into keys from jsonb_object_keys(p_data) as x(key);
 if cardinality(keys)<>cardinality(allowed) or not(keys<@allowed) then raise exception 'P05 exact payload required' using errcode='22023';end if;
 -- Every supplied field is a string except explicit boolean/number fields.
 if exists(select 1 from jsonb_each(p_data) x where case when x.key in ('consent','orientation') then jsonb_typeof(x.value)<>'boolean' when x.key='bytes' then jsonb_typeof(x.value)<>'number' else jsonb_typeof(x.value)<>'string' end) then raise exception 'P05 payload type' using errcode='22023';end if;
 if p_op in ('cluster.create','application.create','task.create','notice.create','doc.reserve') then
  if p_expected is not null then raise exception 'P05 expected version invalid' using errcode='22023';end if;
 else
  if p_expected is null or p_expected<1 or p_id is null then raise exception 'P05 expected version invalid' using errcode='22023';end if;
 end if;
 if p_op='cluster.create' then
  if role_name<>'coordinator' or p_id is not null then raise exception 'P05 denied' using errcode='42501';end if;
  who:=(p_data->>'lead')::uuid;
  if not exists(select 1 from eoh_stage_volunteers_private.roles where user_id=who and role='lead' and active and synthetic_only) then raise exception 'P05 denied' using errcode='42501';end if;
  if (select count(*) from eoh_stage_volunteers_private.clusters)>=12 then raise exception 'P05 quota' using errcode='22023';end if;
  insert into eoh_stage_volunteers_private.clusters(title,area,lead) values(p_data->>'title',p_data->>'area',who) returning * into c;
  rid:=c.id;cid:=c.id;ver:=c.version;st:=c.state;
 elsif p_op='cluster.archive' then
  if role_name<>'coordinator' then raise exception 'P05 denied' using errcode='42501';end if;
  select * into c from eoh_stage_volunteers_private.clusters where id=p_id;
  if not found or c.version<>p_expected or c.state<>'active' then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if exists(select 1 from eoh_stage_volunteers_private.memberships where cluster=c.id and state<>'revoked') or exists(select 1 from eoh_stage_volunteers_private.applications where cluster=c.id and state in ('draft','submitted','returned','approved')) or exists(select 1 from eoh_stage_volunteers_private.tasks where cluster=c.id and state not in ('done','cancelled')) or exists(select 1 from eoh_stage_volunteers_private.documents where cluster=c.id and state='reserved') then raise exception 'P05 active dependencies' using errcode='22023';end if;
  update eoh_stage_volunteers_private.clusters set state='archived',version=version+1 where id=c.id returning * into c;
  rid:=c.id;cid:=c.id;ver:=c.version;st:=c.state;
 elsif p_op='application.create' then
  if role_name<>'applicant' or not exists(select 1 from eoh_stage_volunteers_private.clusters where id=p_id and state='active') then raise exception 'P05 denied' using errcode='42501';end if;
  if (select count(*) from eoh_stage_volunteers_private.applications)>=40 or exists(select 1 from eoh_stage_volunteers_private.memberships where cluster=p_id and actor=me) then raise exception 'P05 quota/duplicate' using errcode='22023';end if;
  insert into eoh_stage_volunteers_private.applications(actor,cluster,alias,language,skills,availability,consent) values(me,p_id,p_data->>'alias',p_data->>'language',p_data->>'skills',p_data->>'availability',(p_data->>'consent')::boolean) returning * into a;
  rid:=a.id;cid:=a.cluster;ver:=a.version;st:=a.state;
 elsif p_op like 'application.%' then
  select * into a from eoh_stage_volunteers_private.applications where id=p_id;
  if not found then raise exception 'P05 denied' using errcode='42501';end if;
  if p_op in ('application.save','application.submit','application.withdraw') then
   if role_name<>'applicant' or a.actor<>me then raise exception 'P05 denied' using errcode='42501';end if;
  else
   if a.actor=me or not eoh_stage_volunteers_private.manages(a.cluster) or a.state='draft' then raise exception 'P05 denied' using errcode='42501';end if;
  end if;
  if not exists(select 1 from eoh_stage_volunteers_private.clusters where id=a.cluster and state='active') or a.version<>p_expected then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='application.save' and a.state in ('draft','returned') then
   update eoh_stage_volunteers_private.applications set alias=p_data->>'alias',language=p_data->>'language',skills=p_data->>'skills',availability=p_data->>'availability',consent=(p_data->>'consent')::boolean,version=version+1 where id=a.id returning * into a;
  elsif p_op='application.submit' and a.state in ('draft','returned') and a.consent then
   update eoh_stage_volunteers_private.applications set state='submitted',review_note='',version=version+1 where id=a.id returning * into a;
  elsif p_op='application.withdraw' and a.state not in ('withdrawn','rejected') then
   update eoh_stage_volunteers_private.applications set state='withdrawn',version=version+1 where id=a.id returning * into a;
   update eoh_stage_volunteers_private.memberships set state='revoked',version=version+1 where application=a.id and state<>'revoked';
   update eoh_stage_volunteers_private.tasks set state='cancelled',version=version+1 where cluster=a.cluster and assignee=a.actor and state not in ('done','cancelled');
  elsif p_op in ('application.return','application.reject','application.approve') and a.state='submitted' and eoh_stage_volunteers_private.valid_text(p_data->>'note',500) then
   update eoh_stage_volunteers_private.applications set state=case p_op when 'application.return' then 'returned' when 'application.reject' then 'rejected' else 'approved' end,review_note=p_data->>'note',version=version+1 where id=a.id returning * into a;
   if p_op='application.approve' then
    if not exists(select 1 from eoh_stage_volunteers_private.roles where user_id=a.actor and role='applicant' and active and synthetic_only) then raise exception 'P05 applicant inactive' using errcode='42501';end if;
    insert into eoh_stage_volunteers_private.memberships(actor,cluster,application) values(a.actor,a.cluster,a.id);
   end if;
  else raise exception 'P05 transition' using errcode='22023';end if;
  rid:=a.id;cid:=a.cluster;ver:=a.version;st:=a.state;
 elsif p_op like 'member.%' then
  select * into m from eoh_stage_volunteers_private.memberships where id=p_id;
  if not found or not eoh_stage_volunteers_private.manages(m.cluster) or m.actor=me then raise exception 'P05 denied' using errcode='42501';end if;
  if m.version<>p_expected or not exists(select 1 from eoh_stage_volunteers_private.clusters where id=m.cluster and state='active') then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='member.activate' and m.state='orientation' and p_data->'orientation'='true'::jsonb and exists(select 1 from eoh_stage_volunteers_private.roles where user_id=m.actor and role='applicant' and active and synthetic_only) then
   update eoh_stage_volunteers_private.memberships set state='active',version=version+1 where id=m.id returning * into m;
  elsif p_op='member.revoke' and m.state<>'revoked' then
   update eoh_stage_volunteers_private.memberships set state='revoked',version=version+1 where id=m.id returning * into m;
   update eoh_stage_volunteers_private.applications set state='withdrawn',version=version+1 where id=m.application;
   update eoh_stage_volunteers_private.tasks set state='cancelled',version=version+1 where cluster=m.cluster and assignee=m.actor and state not in ('done','cancelled');
  else raise exception 'P05 transition' using errcode='22023';end if;
  rid:=m.id;cid:=m.cluster;ver:=m.version;st:=m.state;
 elsif p_op='task.create' then
  who:=(p_data->>'assignee')::uuid;
  if not eoh_stage_volunteers_private.manages(p_id) or not eoh_stage_volunteers_private.member_active(p_id,who) then raise exception 'P05 denied' using errcode='42501';end if;
  if (select count(*) from eoh_stage_volunteers_private.tasks)>=80 then raise exception 'P05 quota' using errcode='22023';end if;
  insert into eoh_stage_volunteers_private.tasks(cluster,assignee,title,description,area) values(p_id,who,p_data->>'title',p_data->>'description',p_data->>'area') returning * into t;
  rid:=t.id;cid:=t.cluster;ver:=t.version;st:=t.state;
 elsif p_op like 'task.%' then
  select * into t from eoh_stage_volunteers_private.tasks where id=p_id;
  if not found then raise exception 'P05 denied' using errcode='42501';end if;
  if p_op in ('task.start','task.finish') then
   if t.assignee<>me or not eoh_stage_volunteers_private.member_active(t.cluster,me) then raise exception 'P05 denied' using errcode='42501';end if;
  elsif not eoh_stage_volunteers_private.manages(t.cluster) or t.assignee=me then raise exception 'P05 denied' using errcode='42501';end if;
  if t.version<>p_expected or not exists(select 1 from eoh_stage_volunteers_private.clusters where id=t.cluster and state='active') then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='task.start' and t.state='assigned' then update eoh_stage_volunteers_private.tasks set state='in_progress',version=version+1 where id=t.id returning * into t;
  elsif p_op='task.finish' and t.state='in_progress' and eoh_stage_volunteers_private.valid_text(p_data->>'note',500) then update eoh_stage_volunteers_private.tasks set state='review',feedback=p_data->>'note',version=version+1 where id=t.id returning * into t;
  elsif p_op in ('task.accept','task.return') and t.state='review' and eoh_stage_volunteers_private.member_active(t.cluster,t.assignee) and eoh_stage_volunteers_private.valid_text(p_data->>'note',500) then update eoh_stage_volunteers_private.tasks set state=case p_op when 'task.accept' then 'done' else 'in_progress' end,review_note=p_data->>'note',version=version+1 where id=t.id returning * into t;
  elsif p_op='task.cancel' and t.state not in ('done','cancelled') then update eoh_stage_volunteers_private.tasks set state='cancelled',version=version+1 where id=t.id returning * into t;
  else raise exception 'P05 transition' using errcode='22023';end if;
  rid:=t.id;cid:=t.cluster;ver:=t.version;st:=t.state;
 elsif p_op='notice.create' then
  if not eoh_stage_volunteers_private.manages(p_id) or not exists(select 1 from eoh_stage_volunteers_private.clusters where id=p_id and state='active') then raise exception 'P05 denied' using errcode='42501';end if;
  if (select count(*) from eoh_stage_volunteers_private.notices)>=40 then raise exception 'P05 quota' using errcode='22023';end if;
  insert into eoh_stage_volunteers_private.notices(cluster,title,body,language) values(p_id,p_data->>'title',p_data->>'body',p_data->>'language') returning * into n;
  rid:=n.id;cid:=n.cluster;ver:=n.version;st:=n.state;
 elsif p_op like 'notice.%' then
  select * into n from eoh_stage_volunteers_private.notices where id=p_id;
  if not found or not eoh_stage_volunteers_private.manages(n.cluster) then raise exception 'P05 denied' using errcode='42501';end if;
  if n.version<>p_expected or not exists(select 1 from eoh_stage_volunteers_private.clusters where id=n.cluster and state='active') then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='notice.publish' and n.state='draft' then update eoh_stage_volunteers_private.notices set state='published',version=version+1 where id=n.id returning * into n;
  elsif p_op='notice.withdraw' and n.state='published' then update eoh_stage_volunteers_private.notices set state='withdrawn',version=version+1 where id=n.id returning * into n;
  else raise exception 'P05 transition' using errcode='22023';end if;
  rid:=n.id;cid:=n.cluster;ver:=n.version;st:=n.state;
 elsif p_op='doc.reserve' then
  if not eoh_stage_volunteers_private.manages(p_id) or not exists(select 1 from eoh_stage_volunteers_private.clusters where id=p_id and state='active') then raise exception 'P05 denied' using errcode='42501';end if;
  num:=(p_data->>'bytes')::numeric;
  if num<>trunc(num) or num not between 8 and 524288 then raise exception 'P05 file invalid' using errcode='22023';end if;
  if (select count(*) from eoh_stage_volunteers_private.documents where state<>'released')>=4 or (select count(*) from eoh_stage_volunteers_private.documents)>=10 then raise exception 'P05 file quota' using errcode='22023';end if;
  rid:=gen_random_uuid();
  insert into eoh_stage_volunteers_private.documents(id,cluster,uploader,title,language,path,bytes,sha256)
   values(rid,p_id,me,p_data->>'title',p_data->>'language',me::text||'/'||p_id::text||'/'||rid::text||'.pdf',num::integer,p_data->>'sha256') returning * into d;
  rid:=d.id;cid:=d.cluster;ver:=d.version;st:=d.state;
 elsif p_op like 'doc.%' then
  select * into d from eoh_stage_volunteers_private.documents where id=p_id;
  if not found or not eoh_stage_volunteers_private.manages(d.cluster) then raise exception 'P05 denied' using errcode='42501';end if;
  if d.version<>p_expected or not exists(select 1 from eoh_stage_volunteers_private.clusters where id=d.cluster and state='active') then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='doc.confirm' and d.state='reserved' and d.uploader=me and d.sha256=p_data->>'sha256' and eoh_stage_volunteers_private.object_present(d) then
   update eoh_stage_volunteers_private.documents set state='confirmed',version=version+1 where id=d.id returning * into d;
  elsif p_op='doc.release' and d.state='reserved' and d.uploader=me and d.expires_at<=clock_timestamp() and not exists(select 1 from storage.objects where bucket_id='eoh-stage-volunteers-synthetic' and name=d.path) then
   update eoh_stage_volunteers_private.documents set state='released',version=version+1 where id=d.id returning * into d;
  elsif p_op='doc.publish' and d.state='confirmed' and eoh_stage_volunteers_private.object_present(d) then
   update eoh_stage_volunteers_private.documents set state='published',version=version+1 where id=d.id returning * into d;
  elsif p_op='doc.withdraw' and d.state='published' then update eoh_stage_volunteers_private.documents set state='withdrawn',version=version+1 where id=d.id returning * into d;
  else raise exception 'P05 transition/file unverified' using errcode='22023';end if;
  rid:=d.id;cid:=d.cluster;ver:=d.version;st:=d.state;
 else raise exception 'P05 invalid' using errcode='22023';end if;
 res:=jsonb_build_object('id',rid,'version',ver,'state',st,'op',p_op);
 insert into eoh_stage_volunteers_private.events(actor,cluster,operation,record_id,version) values(me,cid,p_op,rid,ver);
 insert into eoh_stage_volunteers_private.requests(actor,request_id,op,target,expected,payload,receipt) values(me,p_request,p_op,p_id,p_expected,p_data,res);
 return res;
end$$;
-- All private implementation functions default-deny; only narrow endpoints and
-- Storage helpers executable by authenticated. No public security-definer RPC.
revoke all on all functions in schema eoh_stage_volunteers_private from public,anon,authenticated,service_role;
grant execute on function eoh_stage_volunteers_private.snapshot(),eoh_stage_volunteers_private.change(text,uuid,integer,uuid,jsonb),eoh_stage_volunteers_private.can_upload(text,text),eoh_stage_volunteers_private.can_read_verification(text,text) to authenticated;
create function public.eoh_stage_volunteers_snapshot() returns jsonb language sql security invoker set search_path='' as $$
 select eoh_stage_volunteers_private.snapshot()
$$;
create function public.eoh_stage_volunteers_change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$
 select eoh_stage_volunteers_private.change(p_op,p_id,p_expected,p_request,p_data)
$$;
revoke all on function public.eoh_stage_volunteers_snapshot(),public.eoh_stage_volunteers_change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.eoh_stage_volunteers_snapshot(),public.eoh_stage_volunteers_change(text,uuid,integer,uuid,jsonb) to authenticated;
commit;
