-- REVIEW ONLY. Apply after the reviewed required MFA and central appointments migrations.
-- New production-shaped volunteer records reference the canonical central cluster UUID directly.
-- No synthetic accounts, role grants, data, bucket, or document access. Disabled by default.
begin;
create schema eoh_admin_v3_volunteers_private;
revoke all on schema eoh_admin_v3_volunteers_private from public,anon,authenticated;
grant usage on schema eoh_admin_v3_volunteers_private to authenticated,anon;
create table eoh_admin_v3_volunteers_private.release_control(
 singleton boolean primary key default true check(singleton),enabled boolean not null default false,
 intake_open boolean not null default false, notice_revision text, notices jsonb,
 check(not intake_open or (enabled and notice_revision is not null and char_length(notice_revision) between 1 and 100 and notices is not null))
);
insert into eoh_admin_v3_volunteers_private.release_control(singleton,enabled) values(true,false);
create function eoh_admin_v3_volunteers_private.valid_text(p text,n integer) returns boolean language sql immutable set search_path='' as $$
 select coalesce(char_length(p) between 1 and n and p~'[^[:space:]]' and regexp_replace(p,E'[\n\r\t]','','g') !~ '[[:cntrl:]]',false)
$$;
create table eoh_admin_v3_volunteers_private.applications(
 id uuid primary key default gen_random_uuid(), actor uuid not null references auth.users(id),
 cluster uuid not null references eoh_admin_v3_appointments_private.clusters(id), state text not null default 'draft' check(state in ('draft','submitted','returned','approved','rejected','withdrawn')),
 alias text not null check(eoh_admin_v3_volunteers_private.valid_text(alias,60)), language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 skills text not null check(eoh_admin_v3_volunteers_private.valid_text(skills,500)), availability text not null check(eoh_admin_v3_volunteers_private.valid_text(availability,180)),
 consent boolean not null default false, notice_revision text not null check(char_length(notice_revision) between 1 and 100), review_note text not null default '' check(char_length(review_note)<=500), version integer not null default 1 check(version>0),
 created_at timestamptz not null default now()
);
create index p05_app_actor on eoh_admin_v3_volunteers_private.applications(actor);
create index p05_app_cluster on eoh_admin_v3_volunteers_private.applications(cluster);
create unique index p05_app_one_open on eoh_admin_v3_volunteers_private.applications(actor,cluster) where state not in ('rejected','withdrawn');
create table eoh_admin_v3_volunteers_private.memberships(
 id uuid primary key default gen_random_uuid(), actor uuid not null references auth.users(id),
 cluster uuid not null references eoh_admin_v3_appointments_private.clusters(id), application uuid not null unique references eoh_admin_v3_volunteers_private.applications(id),
 state text not null default 'orientation' check(state in ('orientation','active','revoked')),
 version integer not null default 1 check(version>0), unique(actor,cluster)
);
create index p05_members_cluster on eoh_admin_v3_volunteers_private.memberships(cluster);
create table eoh_admin_v3_volunteers_private.tasks(
 id uuid primary key default gen_random_uuid(), cluster uuid not null references eoh_admin_v3_appointments_private.clusters(id),
 assignee uuid not null references auth.users(id), title text not null check(eoh_admin_v3_volunteers_private.valid_text(title,120)),
 description text not null check(eoh_admin_v3_volunteers_private.valid_text(description,800)), area text not null check(area in ('community','education','media','technology','research','translation')),
 state text not null default 'assigned' check(state in ('assigned','in_progress','review','done','cancelled')),
 feedback text not null default '' check(char_length(feedback)<=500), review_note text not null default '' check(char_length(review_note)<=500),
 version integer not null default 1 check(version>0)
);
create index p05_task_cluster on eoh_admin_v3_volunteers_private.tasks(cluster);
create index p05_task_assignee on eoh_admin_v3_volunteers_private.tasks(assignee);
create table eoh_admin_v3_volunteers_private.notices(
 id uuid primary key default gen_random_uuid(), cluster uuid not null references eoh_admin_v3_appointments_private.clusters(id),
 title text not null check(eoh_admin_v3_volunteers_private.valid_text(title,120)), body text not null check(eoh_admin_v3_volunteers_private.valid_text(body,1000)),
 language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 state text not null default 'draft' check(state in ('draft','published','withdrawn')), version integer not null default 1 check(version>0)
);
create index p05_notice_cluster on eoh_admin_v3_volunteers_private.notices(cluster);
create table eoh_admin_v3_volunteers_private.events(
 id uuid primary key default gen_random_uuid(), actor uuid not null references auth.users(id),
 cluster uuid not null references eoh_admin_v3_appointments_private.clusters(id), operation text not null, record_id uuid not null,
 version integer not null, happened_at timestamptz not null default clock_timestamp()
);
create index p05_events_actor on eoh_admin_v3_volunteers_private.events(actor);
create index p05_events_cluster on eoh_admin_v3_volunteers_private.events(cluster);
create table eoh_admin_v3_volunteers_private.requests(
 actor uuid not null references auth.users(id), request_id uuid not null,
 mode text not null check(mode in ('lead','applicant')), op text not null, target uuid, expected integer, payload jsonb not null, receipt jsonb not null,
 cluster uuid not null references eoh_admin_v3_appointments_private.clusters(id), at timestamptz not null default clock_timestamp(),
 primary key(actor,request_id)
);
alter table eoh_admin_v3_volunteers_private.release_control enable row level security;
alter table eoh_admin_v3_volunteers_private.applications enable row level security;
alter table eoh_admin_v3_volunteers_private.memberships enable row level security;
alter table eoh_admin_v3_volunteers_private.tasks enable row level security;
alter table eoh_admin_v3_volunteers_private.notices enable row level security;
alter table eoh_admin_v3_volunteers_private.events enable row level security;
alter table eoh_admin_v3_volunteers_private.requests enable row level security;
revoke all on all tables in schema eoh_admin_v3_volunteers_private from public,anon,authenticated;

-- Projection is a read-only view, not a parallel source of truth. The initial approval timestamp
-- remains unchanged on replacement, suspension or resume. Area is a display mapping, not authority.
create view eoh_admin_v3_volunteers_private.clusters with (security_invoker=true) as
select c.id,c.title,
 case c.department when 'academy' then 'education' when 'media' then 'media' when 'radio' then 'media' when 'tv' then 'media' when 'social' then 'media'
 when 'digital_economy' then 'technology' when 'nexus' then 'technology' when 'library' then 'research' when 'literature' then 'research' else 'community' end area,
 c.leader as lead,case when c.active then 'active' else 'archived' end state,c.version,
 (select min(p.reviewed_at) from eoh_admin_v3_appointments_private.proposals p where p.cluster_id=c.id and p.department=c.department and p.operation='create' and p.state='approved') created_at,
 c.department
from eoh_admin_v3_appointments_private.clusters c;
revoke all on eoh_admin_v3_volunteers_private.clusters from public,anon,authenticated;

create function eoh_admin_v3_volunteers_private.feature_ready() returns boolean
language sql stable set search_path='' as $$
 select eoh_admin_v3_appointments_private.feature_ready() and
 coalesce((select enabled from eoh_admin_v3_volunteers_private.release_control where singleton),false)
$$;
-- Anonymous availability discloses only release status and the approved public notice.
-- Intake requires a reviewed revision and all nine translations. No default legal text.
create function eoh_admin_v3_volunteers_private.intake_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('contract',1,'workspace_available',q.ready,'intake_open',q.open,
 'notice_revision',case when q.open then q.notice_revision else null end,
 'notices',case when q.open then q.notices else null end)
 from (select r.notice_revision,r.notices,eoh_admin_v3_volunteers_private.feature_ready() ready,
 eoh_admin_v3_volunteers_private.feature_ready() and r.intake_open and
 eoh_admin_v3_volunteers_private.valid_text(r.notice_revision,100) and
 case when jsonb_typeof(r.notices)='object' then
 (select count(*)=9 from jsonb_object_keys(r.notices)) and not exists(
 select 1 from unnest(array['en','tr','ru','de','es','fr','pt','zh','ar']) k
 where jsonb_typeof(r.notices->k) is distinct from 'string' or not eoh_admin_v3_volunteers_private.valid_text(r.notices->>k,12000))
 else false end as open
 from eoh_admin_v3_volunteers_private.release_control r where r.singleton) q
$$;
create function eoh_admin_v3_volunteers_private.manages(c uuid) returns boolean
language sql stable set search_path='' as $$
 select eoh_admin_v3_volunteers_private.feature_ready() and exists(
 select 1 from eoh_admin_v3_volunteers_private.clusters v
 where v.id=c and v.state='active' and eoh_admin_v3_appointments_private.access_core(eoh_admin_v3_auth_private.session_actor(true),v.department,v.id))
$$;
create function eoh_admin_v3_volunteers_private.member_active(c uuid,a uuid) returns boolean
language sql stable set search_path='' as $$
 select eoh_admin_v3_volunteers_private.feature_ready() and eoh_admin_v3_appointments_private.valid_identity(a)
 and exists(select 1 from eoh_admin_v3_volunteers_private.memberships m join eoh_admin_v3_volunteers_private.clusters cl on cl.id=m.cluster
 where m.cluster=c and m.actor=a and m.state='active' and cl.state='active')
$$;
create function eoh_admin_v3_volunteers_private.actor(p_mode text,p_expected_actor uuid) returns uuid
language plpgsql stable set search_path='' as $$
declare me uuid:=eoh_admin_v3_auth_private.session_actor(p_mode='lead');
begin
 if p_mode is null or p_mode not in ('lead','applicant') or me is null or me is distinct from p_expected_actor
 or not eoh_admin_v3_volunteers_private.feature_ready() or not eoh_admin_v3_appointments_private.valid_identity(me)
 or (p_mode='lead' and not exists(select 1 from eoh_admin_v3_volunteers_private.clusters c where eoh_admin_v3_volunteers_private.manages(c.id)))
 then raise exception 'volunteer session denied' using errcode='42501';end if;
 return me;
end $$;
-- Lead entry is an independent workspace, never a legacy admin grant. AAL1 eligibility
-- is used solely for entering the MFA setup/challenge path, not for operational access.
create function eoh_admin_v3_volunteers_private.access_state() returns jsonb
language sql stable security definer set search_path='' as $$
 select jsonb_build_object('contract',1,'actor',auth.uid(),'workspace','volunteers',
 'eligible',q.eligible,'authorized',q.eligible and eoh_admin_v3_auth_private.session_actor(true) is not null)
 from (select eoh_admin_v3_volunteers_private.feature_ready() and exists(
 select 1 from eoh_admin_v3_volunteers_private.clusters c
 where c.state='active' and eoh_admin_v3_appointments_private.access_core(eoh_admin_v3_auth_private.session_actor(false),c.department,c.id)) eligible) q
$$;

create function eoh_admin_v3_volunteers_private.snapshot(p_mode text,p_expected_actor uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare me uuid:=eoh_admin_v3_volunteers_private.actor(p_mode,p_expected_actor); j jsonb;
begin
 select jsonb_build_object('actor',me,'role',p_mode,'leads','[]'::jsonb,
 'clusters',coalesce((select jsonb_agg((to_jsonb(c)-'lead') || case when p_mode='lead' then jsonb_build_object('lead',c.lead,'managed',true) else jsonb_build_object('managed',false) end order by c.created_at,c.id)
 from eoh_admin_v3_volunteers_private.clusters c where c.state='active' and (p_mode='applicant' or eoh_admin_v3_volunteers_private.manages(c.id))),'[]'::jsonb),
 'applications',coalesce((select jsonb_agg(to_jsonb(a) order by a.created_at,a.id) from eoh_admin_v3_volunteers_private.applications a
 where (p_mode='applicant' and a.actor=me) or (p_mode='lead' and a.state<>'draft' and eoh_admin_v3_volunteers_private.manages(a.cluster))),'[]'::jsonb),
 'members',coalesce((select jsonb_agg(to_jsonb(m) order by m.id) from eoh_admin_v3_volunteers_private.memberships m
 where (p_mode='applicant' and m.actor=me) or (p_mode='lead' and eoh_admin_v3_volunteers_private.manages(m.cluster))),'[]'::jsonb),
 'tasks',coalesce((select jsonb_agg(to_jsonb(t) order by t.id) from eoh_admin_v3_volunteers_private.tasks t
 where (p_mode='lead' and eoh_admin_v3_volunteers_private.manages(t.cluster)) or (p_mode='applicant' and t.assignee=me and eoh_admin_v3_volunteers_private.member_active(t.cluster,me))),'[]'::jsonb),
 'notices',coalesce((select jsonb_agg(to_jsonb(n) order by n.id) from eoh_admin_v3_volunteers_private.notices n
 where (p_mode='lead' and eoh_admin_v3_volunteers_private.manages(n.cluster)) or (p_mode='applicant' and n.state='published' and eoh_admin_v3_volunteers_private.member_active(n.cluster,me))),'[]'::jsonb),
 'docs','[]'::jsonb,
 'events',coalesce((select jsonb_agg(to_jsonb(e) order by e.happened_at desc,e.id) from (select e.* from eoh_admin_v3_volunteers_private.events e
 where (p_mode='applicant' and e.actor=me and e.operation in ('application.create','application.save','application.submit','application.withdraw','task.start','task.finish'))
 or (p_mode='lead' and eoh_admin_v3_volunteers_private.manages(e.cluster) and not exists(select 1 from eoh_admin_v3_volunteers_private.applications a where a.id=e.record_id and a.state='draft'))
 order by e.happened_at desc,e.id limit 300) e),'[]'::jsonb)) into j;
 if jsonb_array_length(j->'clusters')>500 or jsonb_array_length(j->'applications')>500 or jsonb_array_length(j->'members')>500 or jsonb_array_length(j->'tasks')>500 or jsonb_array_length(j->'notices')>500 then raise exception 'volunteer paging required' using errcode='54000';end if;
 return j || case when p_mode='applicant' then jsonb_build_object('intake',eoh_admin_v3_volunteers_private.intake_state()) else '{}'::jsonb end;
end $$;
create function eoh_admin_v3_volunteers_private.change(p_mode text,p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb,p_expected_actor uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid; role_name text:=p_mode; prior eoh_admin_v3_volunteers_private.requests;
 a eoh_admin_v3_volunteers_private.applications; m eoh_admin_v3_volunteers_private.memberships;
 t eoh_admin_v3_volunteers_private.tasks; n eoh_admin_v3_volunteers_private.notices;
 rid uuid; cid uuid; ver integer; st text; res jsonb; who uuid; keys text[]; allowed text[]; intake jsonb;
begin
 if p_request is null or p_op is null or p_id is null or jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>6000 then raise exception 'P05 invalid' using errcode='22023';end if;
 -- Same lock as central approval, handoff and suspension: authorization is checked after it.
 perform pg_advisory_xact_lock(2026122919);
 me:=eoh_admin_v3_volunteers_private.actor(p_mode,p_expected_actor);
 if p_op like 'doc.%' or p_op like 'cluster.%' then raise exception 'central approval owns cluster status; document transfer disabled' using errcode='42501';end if;
 -- Resolve target to the canonical cluster and check current authority BEFORE returning any replay.
 cid:=case
 when p_op in ('application.create','task.create','notice.create') then p_id
 when p_op like 'application.%' then (select cluster from eoh_admin_v3_volunteers_private.applications where id=p_id)
 when p_op like 'member.%' then (select cluster from eoh_admin_v3_volunteers_private.memberships where id=p_id)
 when p_op like 'task.%' then (select cluster from eoh_admin_v3_volunteers_private.tasks where id=p_id)
 when p_op like 'notice.%' then (select cluster from eoh_admin_v3_volunteers_private.notices where id=p_id)
 else null end;
 if p_op in ('application.create','application.save','application.submit') then
  intake:=eoh_admin_v3_volunteers_private.intake_state();
  if (intake->>'intake_open')::boolean is distinct from true then raise exception 'intake closed' using errcode='42501';end if;
  if p_data->>'notice_revision' is distinct from intake->>'notice_revision' then raise exception 'notice changed' using errcode='22023';end if;
 end if;
 if cid is null then raise exception 'P05 scope denied' using errcode='42501';end if;
 if p_mode='lead' then
  if p_op in ('application.create','application.save','application.submit','application.withdraw','task.start','task.finish')
   or not eoh_admin_v3_volunteers_private.manages(cid) then raise exception 'P05 lead scope denied' using errcode='42501';end if;
 else
  if p_op='application.create' then
   if not exists(select 1 from eoh_admin_v3_volunteers_private.clusters where id=cid and state='active' and lead<>me) then raise exception 'P05 application denied' using errcode='42501';end if;
  elsif p_op in ('application.save','application.submit','application.withdraw') then
   if not exists(select 1 from eoh_admin_v3_volunteers_private.applications where id=p_id and actor=me)
    or (p_op<>'application.withdraw' and not exists(select 1 from eoh_admin_v3_volunteers_private.clusters where id=cid and state='active'))
   then raise exception 'P05 application denied' using errcode='42501';end if;
  elsif p_op in ('task.start','task.finish') then
   if not exists(select 1 from eoh_admin_v3_volunteers_private.tasks where id=p_id and assignee=me and eoh_admin_v3_volunteers_private.member_active(cid,me)) then raise exception 'P05 task denied' using errcode='42501';end if;
  else raise exception 'P05 applicant scope denied' using errcode='42501';end if;
 end if;
 select * into prior from eoh_admin_v3_volunteers_private.requests where actor=me and request_id=p_request;
 if found then
  if prior.mode is distinct from p_mode or prior.cluster is distinct from cid or prior.op is distinct from p_op or prior.target is distinct from p_id or prior.expected is distinct from p_expected or prior.payload is distinct from p_data then raise exception 'P05 replay mismatch' using errcode='22023';end if;
  return prior.receipt;
 end if;
 allowed:=case p_op
 when 'application.create' then array['alias','language','skills','availability','consent','notice_revision']
 when 'application.save' then array['alias','language','skills','availability','consent','notice_revision']
 when 'application.return' then array['note'] when 'application.reject' then array['note'] when 'application.approve' then array['note']
 when 'member.activate' then array['orientation']
 when 'task.create' then array['assignee','title','description','area']
 when 'task.finish' then array['note'] when 'task.return' then array['note'] when 'task.accept' then array['note']
 when 'notice.create' then array['title','body','language']
 when 'application.submit' then array['notice_revision'] when 'application.withdraw' then array[]::text[]
 when 'member.revoke' then array[]::text[] when 'task.start' then array[]::text[] when 'task.cancel' then array[]::text[]
 when 'notice.publish' then array[]::text[] when 'notice.withdraw' then array[]::text[]
 else null end;
 if allowed is null then raise exception 'P05 operation invalid' using errcode='22023';end if;
 select coalesce(array_agg(key order by key),array[]::text[]) into keys from jsonb_object_keys(p_data) as x(key);
 if cardinality(keys)<>cardinality(allowed) or not(keys<@allowed) then raise exception 'P05 exact payload required' using errcode='22023';end if;
 -- Every supplied field is a string except explicit boolean/number fields.
 if exists(select 1 from jsonb_each(p_data) x where case when x.key in ('consent','orientation') then jsonb_typeof(x.value)<>'boolean' else jsonb_typeof(x.value)<>'string' end) then raise exception 'P05 payload type' using errcode='22023';end if;
 if p_op in ('application.create','task.create','notice.create') then
  if p_expected is not null then raise exception 'P05 expected version invalid' using errcode='22023';end if;
 else
  if p_expected is null or p_expected<1 or p_id is null then raise exception 'P05 expected version invalid' using errcode='22023';end if;
 end if;
 if p_op='application.create' then
  if role_name<>'applicant' or not exists(select 1 from eoh_admin_v3_volunteers_private.clusters where id=p_id and state='active') then raise exception 'P05 denied' using errcode='42501';end if;
  if exists(select 1 from eoh_admin_v3_volunteers_private.memberships where cluster=p_id and actor=me) then raise exception 'P05 quota/duplicate' using errcode='22023';end if;
  insert into eoh_admin_v3_volunteers_private.applications(actor,cluster,alias,language,skills,availability,consent,notice_revision) values(me,p_id,p_data->>'alias',p_data->>'language',p_data->>'skills',p_data->>'availability',(p_data->>'consent')::boolean,p_data->>'notice_revision') returning * into a;
  rid:=a.id;cid:=a.cluster;ver:=a.version;st:=a.state;
 elsif p_op like 'application.%' then
  select * into a from eoh_admin_v3_volunteers_private.applications where id=p_id;
  if not found then raise exception 'P05 denied' using errcode='42501';end if;
  if p_op in ('application.save','application.submit','application.withdraw') then
   if role_name<>'applicant' or a.actor<>me then raise exception 'P05 denied' using errcode='42501';end if;
  else
   if a.actor=me or not eoh_admin_v3_volunteers_private.manages(a.cluster) or a.state='draft' then raise exception 'P05 denied' using errcode='42501';end if;
  end if;
  if (p_op<>'application.withdraw' and not exists(select 1 from eoh_admin_v3_volunteers_private.clusters where id=a.cluster and state='active')) or a.version<>p_expected then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='application.save' and a.state in ('draft','returned') then
   update eoh_admin_v3_volunteers_private.applications set alias=p_data->>'alias',language=p_data->>'language',skills=p_data->>'skills',availability=p_data->>'availability',consent=(p_data->>'consent')::boolean,notice_revision=p_data->>'notice_revision',version=version+1 where id=a.id returning * into a;
  elsif p_op='application.submit' and a.state in ('draft','returned') and a.consent and a.notice_revision=p_data->>'notice_revision' then
   update eoh_admin_v3_volunteers_private.applications set state='submitted',review_note='',version=version+1 where id=a.id returning * into a;
  elsif p_op='application.withdraw' and a.state not in ('withdrawn','rejected') then
   update eoh_admin_v3_volunteers_private.applications set state='withdrawn',version=version+1 where id=a.id returning * into a;
   update eoh_admin_v3_volunteers_private.memberships set state='revoked',version=version+1 where application=a.id and state<>'revoked';
   update eoh_admin_v3_volunteers_private.tasks set state='cancelled',version=version+1 where cluster=a.cluster and assignee=a.actor and state not in ('done','cancelled');
  elsif p_op in ('application.return','application.reject','application.approve') and a.state='submitted' and eoh_admin_v3_volunteers_private.valid_text(p_data->>'note',500) then
   update eoh_admin_v3_volunteers_private.applications set state=case p_op when 'application.return' then 'returned' when 'application.reject' then 'rejected' else 'approved' end,review_note=p_data->>'note',version=version+1 where id=a.id returning * into a;
   if p_op='application.approve' then
    if not eoh_admin_v3_appointments_private.valid_identity(a.actor) then raise exception 'P05 applicant inactive' using errcode='42501';end if;
    insert into eoh_admin_v3_volunteers_private.memberships(actor,cluster,application) values(a.actor,a.cluster,a.id);
   end if;
  else raise exception 'P05 transition' using errcode='22023';end if;
  rid:=a.id;cid:=a.cluster;ver:=a.version;st:=a.state;
 elsif p_op like 'member.%' then
  select * into m from eoh_admin_v3_volunteers_private.memberships where id=p_id;
  if not found or not eoh_admin_v3_volunteers_private.manages(m.cluster) or m.actor=me then raise exception 'P05 denied' using errcode='42501';end if;
  if m.version<>p_expected or not exists(select 1 from eoh_admin_v3_volunteers_private.clusters where id=m.cluster and state='active') then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='member.activate' and m.state='orientation' and p_data->'orientation'='true'::jsonb and eoh_admin_v3_appointments_private.valid_identity(m.actor) then
   update eoh_admin_v3_volunteers_private.memberships set state='active',version=version+1 where id=m.id returning * into m;
  elsif p_op='member.revoke' and m.state<>'revoked' then
   update eoh_admin_v3_volunteers_private.memberships set state='revoked',version=version+1 where id=m.id returning * into m;
   update eoh_admin_v3_volunteers_private.applications set state='withdrawn',version=version+1 where id=m.application;
   update eoh_admin_v3_volunteers_private.tasks set state='cancelled',version=version+1 where cluster=m.cluster and assignee=m.actor and state not in ('done','cancelled');
  else raise exception 'P05 transition' using errcode='22023';end if;
  rid:=m.id;cid:=m.cluster;ver:=m.version;st:=m.state;
 elsif p_op='task.create' then
  who:=(p_data->>'assignee')::uuid;
  if who=me or not eoh_admin_v3_volunteers_private.manages(p_id) or not eoh_admin_v3_volunteers_private.member_active(p_id,who) then raise exception 'P05 denied' using errcode='42501';end if;
  insert into eoh_admin_v3_volunteers_private.tasks(cluster,assignee,title,description,area) values(p_id,who,p_data->>'title',p_data->>'description',p_data->>'area') returning * into t;
  rid:=t.id;cid:=t.cluster;ver:=t.version;st:=t.state;
 elsif p_op like 'task.%' then
  select * into t from eoh_admin_v3_volunteers_private.tasks where id=p_id;
  if not found then raise exception 'P05 denied' using errcode='42501';end if;
  if p_op in ('task.start','task.finish') then
   if t.assignee<>me or not eoh_admin_v3_volunteers_private.member_active(t.cluster,me) then raise exception 'P05 denied' using errcode='42501';end if;
  elsif not eoh_admin_v3_volunteers_private.manages(t.cluster) or t.assignee=me then raise exception 'P05 denied' using errcode='42501';end if;
  if t.version<>p_expected or not exists(select 1 from eoh_admin_v3_volunteers_private.clusters where id=t.cluster and state='active') then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='task.start' and t.state='assigned' then update eoh_admin_v3_volunteers_private.tasks set state='in_progress',version=version+1 where id=t.id returning * into t;
  elsif p_op='task.finish' and t.state='in_progress' and eoh_admin_v3_volunteers_private.valid_text(p_data->>'note',500) then update eoh_admin_v3_volunteers_private.tasks set state='review',feedback=p_data->>'note',version=version+1 where id=t.id returning * into t;
  elsif p_op in ('task.accept','task.return') and t.state='review' and eoh_admin_v3_volunteers_private.member_active(t.cluster,t.assignee) and eoh_admin_v3_volunteers_private.valid_text(p_data->>'note',500) then update eoh_admin_v3_volunteers_private.tasks set state=case p_op when 'task.accept' then 'done' else 'in_progress' end,review_note=p_data->>'note',version=version+1 where id=t.id returning * into t;
  elsif p_op='task.cancel' and t.state not in ('done','cancelled') then update eoh_admin_v3_volunteers_private.tasks set state='cancelled',version=version+1 where id=t.id returning * into t;
  else raise exception 'P05 transition' using errcode='22023';end if;
  rid:=t.id;cid:=t.cluster;ver:=t.version;st:=t.state;
 elsif p_op='notice.create' then
  if not eoh_admin_v3_volunteers_private.manages(p_id) or not exists(select 1 from eoh_admin_v3_volunteers_private.clusters where id=p_id and state='active') then raise exception 'P05 denied' using errcode='42501';end if;
  insert into eoh_admin_v3_volunteers_private.notices(cluster,title,body,language) values(p_id,p_data->>'title',p_data->>'body',p_data->>'language') returning * into n;
  rid:=n.id;cid:=n.cluster;ver:=n.version;st:=n.state;
 elsif p_op like 'notice.%' then
  select * into n from eoh_admin_v3_volunteers_private.notices where id=p_id;
  if not found or not eoh_admin_v3_volunteers_private.manages(n.cluster) then raise exception 'P05 denied' using errcode='42501';end if;
  if n.version<>p_expected or not exists(select 1 from eoh_admin_v3_volunteers_private.clusters where id=n.cluster and state='active') then raise exception 'P05 stale/transition' using errcode='22023';end if;
  if p_op='notice.publish' and n.state='draft' then update eoh_admin_v3_volunteers_private.notices set state='published',version=version+1 where id=n.id returning * into n;
  elsif p_op='notice.withdraw' and n.state='published' then update eoh_admin_v3_volunteers_private.notices set state='withdrawn',version=version+1 where id=n.id returning * into n;
  else raise exception 'P05 transition' using errcode='22023';end if;
  rid:=n.id;cid:=n.cluster;ver:=n.version;st:=n.state;
 else raise exception 'P05 invalid' using errcode='22023';end if;
 res:=jsonb_build_object('id',rid,'version',ver,'state',st,'op',p_op);
 insert into eoh_admin_v3_volunteers_private.events(actor,cluster,operation,record_id,version) values(me,cid,p_op,rid,ver);
 insert into eoh_admin_v3_volunteers_private.requests(actor,request_id,mode,op,target,expected,payload,receipt,cluster) values(me,p_request,p_mode,p_op,p_id,p_expected,p_data,res,cid);
 return res;
end$$;

-- Central oversight gets aggregate counts, never personal applications, documents or task contents.
create function eoh_admin_v3_appointments_private.volunteer_summary(p_cluster uuid) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('linked',eoh_admin_v3_volunteers_private.feature_ready() and exists(select 1 from eoh_admin_v3_volunteers_private.clusters c where c.id=p_cluster),
 'pending_applications',(select count(*) from eoh_admin_v3_volunteers_private.applications a where a.cluster=p_cluster and a.state='submitted'),
 'active_members',(select count(*) from eoh_admin_v3_volunteers_private.memberships m where m.cluster=p_cluster and m.state='active' and eoh_admin_v3_appointments_private.valid_identity(m.actor)),
 'open_tasks',(select count(*) from eoh_admin_v3_volunteers_private.tasks t where t.cluster=p_cluster and t.state not in ('done','cancelled')),
 'completed_tasks',(select count(*) from eoh_admin_v3_volunteers_private.tasks t where t.cluster=p_cluster and t.state='done'))
$$;
revoke all on function eoh_admin_v3_appointments_private.volunteer_summary(uuid) from public,anon,authenticated;
create or replace function eoh_admin_v3_appointments_private.snapshot() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare j jsonb:=eoh_admin_v3_appointments_private.snapshot_core(eoh_admin_v3_appointments_private.authorized_actor(auth.uid())); augmented jsonb;
begin
 select coalesce(jsonb_agg(v||jsonb_build_object('work',eoh_admin_v3_appointments_private.volunteer_summary((v->>'id')::uuid)) order by v->>'title',v->>'id'),'[]'::jsonb) into augmented from jsonb_array_elements(j->'clusters') v;
 return jsonb_set(j,'{clusters}',augmented);
end $$;
revoke all on all functions in schema eoh_admin_v3_volunteers_private from public,anon,authenticated;
grant execute on function eoh_admin_v3_volunteers_private.access_state(),eoh_admin_v3_volunteers_private.snapshot(text,uuid),eoh_admin_v3_volunteers_private.change(text,text,uuid,integer,uuid,jsonb,uuid) to authenticated;
grant execute on function eoh_admin_v3_volunteers_private.intake_state() to anon,authenticated;
create function public.eoh_admin_v3_volunteers_intake_state() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_admin_v3_volunteers_private.intake_state()$$;
revoke all on function public.eoh_admin_v3_volunteers_intake_state() from public,anon,authenticated;
grant execute on function public.eoh_admin_v3_volunteers_intake_state() to anon,authenticated;
create function public.eoh_admin_v3_volunteers_access_state() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_admin_v3_volunteers_private.access_state()$$;
create function public.eoh_admin_v3_volunteers_snapshot(p_mode text,p_expected_actor uuid) returns jsonb language sql stable security invoker set search_path='' as $$select eoh_admin_v3_volunteers_private.snapshot(p_mode,p_expected_actor)$$;
create function public.eoh_admin_v3_volunteers_change(p_mode text,p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb,p_expected_actor uuid) returns jsonb language sql security invoker set search_path='' as $$select eoh_admin_v3_volunteers_private.change(p_mode,p_op,p_id,p_expected,p_request,p_data,p_expected_actor)$$;
revoke all on function public.eoh_admin_v3_volunteers_access_state(),public.eoh_admin_v3_volunteers_snapshot(text,uuid),public.eoh_admin_v3_volunteers_change(text,text,uuid,integer,uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.eoh_admin_v3_volunteers_access_state(),public.eoh_admin_v3_volunteers_snapshot(text,uuid),public.eoh_admin_v3_volunteers_change(text,text,uuid,integer,uuid,jsonb,uuid) to authenticated;
commit;
