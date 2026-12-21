-- P07–P09 synthetic isolated staging; never creates real cases, real alerts or notifications.
begin;
do $$begin
 if exists(select 1 from pg_namespace where nspname='eoh_stage_protection_private')
 or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_protection_%')
 or exists(select 1 from storage.buckets where id='eoh-stage-protection-synthetic')
 or exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'eoh_stage_protection_%') then raise exception 'protection collision';end if;
 if (select relrowsecurity from pg_class where oid='storage.objects'::regclass) is not true then raise exception 'Storage RLS required';end if;
end$$;
create schema eoh_stage_protection_private;
revoke all on schema eoh_stage_protection_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_protection_private to anon,authenticated;
create function eoh_stage_protection_private.require(ok boolean,msg text default 'denied') returns void language plpgsql immutable set search_path='' as $$
begin if ok is distinct from true then raise exception 'protection %',msg using errcode=case when msg='denied' then '42501' else '22023' end;end if;end$$;
create function eoh_stage_protection_private.valid_text(v text,n int) returns boolean language sql immutable set search_path='' as $$
select coalesce(length(v) between 1 and n and v~'[^[:space:]]' and regexp_replace(v,E'[\n\r\t]','','g') !~ '[[:cntrl:]]',false)$$;
create table eoh_stage_protection_private.roles(
 actor uuid primary key,role text not null check(role in('reporter','coordinator','worker','publisher')),
 scopes text[] not null check(scopes<@array['P07','P08','P09']::text[] and cardinality(scopes) between 1 and 3),active boolean not null default true,synthetic_only boolean not null default true check(synthetic_only));
create table eoh_stage_protection_private.cases(
 id uuid primary key default gen_random_uuid(),owner uuid not null references eoh_stage_protection_private.roles(actor),channel text not null check(channel in('P07','P08','P09')),
 language text not null check(language in('tr','en','de','fr','es','pt','ru','zh','ar')),
 title text not null check(eoh_stage_protection_private.valid_text(title,100)),details text not null check(eoh_stage_protection_private.valid_text(details,1200)),
 state text not null default 'draft' check(state in('draft','submitted','returned','assigned','checked','verified','closed','withdrawn')),
 report_consent boolean not null default false,publish_consent boolean not null default false,
 worker uuid references eoh_stage_protection_private.roles(actor),assignment_until timestamptz,source_code text check(source_code is null or source_code~'^TEST-SOURCE-[0-9]{1,6}$'),
 authority_confirmed boolean not null default false,verified_at timestamptz,verified_by uuid references eoh_stage_protection_private.roles(actor),version int not null default 1 check(version>0),
 check((worker is null)=(assignment_until is null)),check(state<>'verified' or (verified_at is not null and verified_by is not null and authority_confirmed)),check(not publish_consent or (report_consent and channel in('P08','P09'))));
create index protection_cases_owner on eoh_stage_protection_private.cases(owner);
create index protection_cases_worker on eoh_stage_protection_private.cases(worker);
create index protection_cases_verifier on eoh_stage_protection_private.cases(verified_by);
create index protection_cases_channel on eoh_stage_protection_private.cases(channel);
create table eoh_stage_protection_private.files(
 id uuid primary key default gen_random_uuid(),case_id uuid not null references eoh_stage_protection_private.cases(id),owner uuid not null references eoh_stage_protection_private.roles(actor),
 title text not null check(eoh_stage_protection_private.valid_text(title,100)),mime text not null check(mime in('image/png','image/jpeg','application/pdf')),
 bytes int not null check(bytes between 8 and 524288),sha256 text not null check(sha256~'^[a-f0-9]{64}$'),path text not null unique,
 state text not null default 'reserved' check(state in('reserved','confirmed','released','withdrawn')),expires_at timestamptz not null default(clock_timestamp()+interval '20 minutes'),version int not null default 1 check(version>0));
create index protection_files_case on eoh_stage_protection_private.files(case_id);
create index protection_files_owner on eoh_stage_protection_private.files(owner);
-- No free text, images, names, exact location, source, case identifier or contact goes into public projection.
create table eoh_stage_protection_private.proposals(
 id uuid primary key default gen_random_uuid(),case_id uuid not null references eoh_stage_protection_private.cases(id),author uuid not null references eoh_stage_protection_private.roles(actor),
 channel text not null check(channel in('P08','P09')),region text not null check(region in('TEST-REGION-A','TEST-REGION-B','TEST-REGION-C')),
 urgency text not null check(urgency in('standard','elevated')),hours int not null check(hours in(1,2,4,12,24)),public_code uuid not null default gen_random_uuid() unique,
 state text not null default 'proposed' check(state in('proposed','approved','rejected','published','withdrawn')),reviewer uuid references eoh_stage_protection_private.roles(actor),
 created_at timestamptz not null default clock_timestamp(),expires_at timestamptz,version int not null default 1 check(version>0),check(state<>'published' or expires_at is not null));
create unique index protection_one_current on eoh_stage_protection_private.proposals(case_id) where state in('proposed','approved','published');
create index protection_proposals_author on eoh_stage_protection_private.proposals(author);
create index protection_proposals_case on eoh_stage_protection_private.proposals(case_id);
create index protection_proposals_reviewer on eoh_stage_protection_private.proposals(reviewer);
create table eoh_stage_protection_private.events(
 id bigint generated always as identity primary key,actor uuid not null references eoh_stage_protection_private.roles(actor),case_id uuid not null references eoh_stage_protection_private.cases(id),
 op text not null,target uuid not null,at timestamptz not null default clock_timestamp());
create index protection_event_actor on eoh_stage_protection_private.events(actor);
create index protection_event_case on eoh_stage_protection_private.events(case_id);
create table eoh_stage_protection_private.replays(actor uuid not null references eoh_stage_protection_private.roles(actor),request uuid not null,op text not null,target uuid,expected int,payload jsonb not null,receipt jsonb not null,primary key(actor,request));
do $$declare t text;begin
 foreach t in array array['roles','cases','files','proposals','events','replays'] loop
 execute format('alter table eoh_stage_protection_private.%I enable row level security',t);
 execute format('revoke all on eoh_stage_protection_private.%I from public,anon,authenticated,service_role',t);
 execute format('create policy protection_default_deny on eoh_stage_protection_private.%I for all to public using(false) with check(false)',t);
 end loop;
end$$;
create function eoh_stage_protection_private.scoped(a uuid,r text,c text) returns boolean language sql stable set search_path='' as $$
select exists(select 1 from eoh_stage_protection_private.roles where actor=a and role=r and active and synthetic_only and c=any(scopes))$$;
create function eoh_stage_protection_private.assigned(a uuid,c eoh_stage_protection_private.cases) returns boolean language sql stable set search_path='' as $$
select coalesce((c).worker=a and (c).assignment_until>statement_timestamp() and (c).state in('assigned','checked','verified') and eoh_stage_protection_private.scoped(a,'worker',(c).channel),false)$$;
create function eoh_stage_protection_private.can_open(a uuid,c eoh_stage_protection_private.cases) returns boolean language sql stable set search_path='' as $$
select coalesce(((c).owner=a and eoh_stage_protection_private.scoped(a,'reporter',(c).channel)) or
 ((c).state not in('draft','returned') and eoh_stage_protection_private.scoped(a,'coordinator',(c).channel)) or eoh_stage_protection_private.assigned(a,c),false)$$;
create function eoh_stage_protection_private.present(f eoh_stage_protection_private.files) returns boolean language sql stable set search_path='' as $$
select exists(select 1 from storage.objects o where o.bucket_id='eoh-stage-protection-synthetic' and o.name=(f).path and o.owner_id=(f).owner::text and o.archived_at is null and not o.is_delete_marker and o.metadata->>'size'=(f).bytes::text and o.metadata->>'mimetype'=(f).mime)$$;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('eoh-stage-protection-synthetic','eoh-stage-protection-synthetic',false,524288,array['image/png','image/jpeg','application/pdf']);
create function eoh_stage_protection_private.can_upload(p_path text,p_owner text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or p_owner is distinct from auth.uid()::text then return false;end if;
 perform pg_advisory_xact_lock(2026122007);
 return exists(select 1 from eoh_stage_protection_private.files f join eoh_stage_protection_private.cases c on c.id=f.case_id where f.path=p_path and f.owner=auth.uid() and c.owner=auth.uid() and f.state='reserved' and f.expires_at>clock_timestamp() and c.state in('draft','returned') and eoh_stage_protection_private.scoped(auth.uid(),'reporter',c.channel))
 and not exists(select 1 from storage.objects where bucket_id='eoh-stage-protection-synthetic' and name=p_path);
end$$;
create policy eoh_stage_protection_upload on storage.objects for insert to authenticated with check(bucket_id='eoh-stage-protection-synthetic' and archived_at is null and not is_delete_marker and eoh_stage_protection_private.can_upload(name,owner_id));
-- No SELECT, UPDATE, DELETE, upsert, signed URL or binary delivery permission added.
create function eoh_stage_protection_private.snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();r eoh_stage_protection_private.roles;
begin
 select * into r from eoh_stage_protection_private.roles where actor=me and active and synthetic_only;
 perform eoh_stage_protection_private.require(me is not null and r.actor is not null);
 return jsonb_build_object('actor',me,'role',r.role,'scopes',r.scopes,
 'cases',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'channel',c.channel,'state',c.state,'version',c.version,'language',c.language,'assignment_until',c.assignment_until) order by c.id) from eoh_stage_protection_private.cases c where eoh_stage_protection_private.can_open(me,c)),'[]'::jsonb),
 'workers',case when r.role='coordinator' then coalesce((select jsonb_agg(jsonb_build_object('actor',w.actor,'scopes',w.scopes) order by w.actor) from eoh_stage_protection_private.roles w where w.active and w.role='worker' and w.synthetic_only and w.scopes&&r.scopes),'[]'::jsonb) else '[]'::jsonb end,
 'proposals',coalesce((select jsonb_agg(jsonb_build_object('id',p.id,'channel',p.channel,'region',p.region,'urgency',p.urgency,'hours',p.hours,'state',p.state,'version',p.version,'expires_at',p.expires_at,'public_code',p.public_code) order by p.id) from eoh_stage_protection_private.proposals p join eoh_stage_protection_private.cases c on c.id=p.case_id where (r.role='publisher' and p.channel=any(r.scopes)) or eoh_stage_protection_private.can_open(me,c)),'[]'::jsonb));
end$$;
-- Explicit open, always audited transactionally. Publisher receives no private case body or evidence.
create function eoh_stage_protection_private.open_case(p_id uuid) returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();c eoh_stage_protection_private.cases;r text;
begin
 perform pg_advisory_xact_lock(2026122007);
 select * into c from eoh_stage_protection_private.cases where id=p_id;
 perform eoh_stage_protection_private.require(me is not null and c.id is not null and eoh_stage_protection_private.can_open(me,c));
 perform eoh_stage_protection_private.require((select count(*) from eoh_stage_protection_private.events)<1000,'audit quota');
 select role into r from eoh_stage_protection_private.roles where actor=me;
 insert into eoh_stage_protection_private.events(actor,case_id,op,target) values(me,c.id,'case.open',c.id);
 return jsonb_build_object('id',c.id,'channel',c.channel,'language',c.language,'title',c.title,'details',c.details,'state',c.state,'version',c.version,
 'publish_consent',c.publish_consent,'report_consent',c.report_consent,'authority_confirmed',case when r='reporter' then null else c.authority_confirmed end,
 'worker',case when r='coordinator' then c.worker else null end,'assignment_until',c.assignment_until,'source_code',case when r in('coordinator','worker') then c.source_code else null end,
 'files',coalesce((select jsonb_agg(case when r='reporter' then to_jsonb(f) else jsonb_build_object('id',f.id,'title',f.title,'mime',f.mime,'bytes',f.bytes) end order by f.id) from eoh_stage_protection_private.files f where f.case_id=c.id and (r='reporter' or f.state='confirmed')),'[]'::jsonb),
 'audit',case when r='coordinator' then coalesce((select jsonb_agg(jsonb_build_object('op',e.op,'actor',e.actor,'at',e.at) order by e.id) from eoh_stage_protection_private.events e where e.case_id=c.id),'[]'::jsonb) else '[]'::jsonb end);
end$$;
-- Read only bounded generic synthetic notices. No P07 public data, no alert dispatch.
create function eoh_stage_protection_private.read_public(p_channel text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform eoh_stage_protection_private.require(p_channel in('P08','P09'),'channel');
 return coalesce((select jsonb_agg(jsonb_build_object('synthetic',true,'code',p.public_code,'channel',p.channel,'region',p.region,'urgency',p.urgency,'expires_at',p.expires_at) order by p.public_code) from eoh_stage_protection_private.proposals p join eoh_stage_protection_private.cases c on c.id=p.case_id where p.channel=p_channel and p.state='published' and p.expires_at>statement_timestamp() and c.state='verified' and c.publish_consent and c.report_consent and c.authority_confirmed and eoh_stage_protection_private.assigned(p.author,c) and eoh_stage_protection_private.scoped(c.verified_by,'coordinator',c.channel) and eoh_stage_protection_private.scoped(c.owner,'reporter',c.channel) and eoh_stage_protection_private.scoped(p.reviewer,'publisher',c.channel)),'[]'::jsonb);
end$$;
create function eoh_stage_protection_private.change(op text,target uuid,expected int,request_id uuid,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();r eoh_stage_protection_private.roles;c eoh_stage_protection_private.cases;f eoh_stage_protection_private.files;p eoh_stage_protection_private.proposals;prev eoh_stage_protection_private.replays;
 allowed text[];keys text[];rid uuid;ver int;st text;cid uuid;result jsonb;ext text;w uuid;
begin
 perform eoh_stage_protection_private.require(me is not null);
 perform pg_advisory_xact_lock(2026122007);
 select * into r from eoh_stage_protection_private.roles where actor=me and active and synthetic_only;
 perform eoh_stage_protection_private.require(r.actor is not null);
 perform eoh_stage_protection_private.require(request_id is not null and op is not null and jsonb_typeof(d)='object' and octet_length(d::text)<=6000,'payload');
 select * into prev from eoh_stage_protection_private.replays x where x.actor=me and x.request=request_id;
 if found then perform eoh_stage_protection_private.require(prev.op=op and prev.target is not distinct from target and prev.expected is not distinct from expected and prev.payload=d,'replay');return prev.receipt;end if;
 perform eoh_stage_protection_private.require((select count(*) from eoh_stage_protection_private.replays)<400 and (select count(*) from eoh_stage_protection_private.events)<1000,'quota');
 allowed:=case op when 'case.create' then array['channel','language','title','details'] when 'case.save' then array['language','title','details']
 when 'case.submit' then array['report_consent','publish_consent'] when 'case.assign' then array['worker']
 when 'case.return' then array[]::text[] when 'case.verify' then array['source_code','authority_confirmed'] when 'case.confirm' then array[]::text[]
 when 'case.withdraw' then array[]::text[] when 'case.close' then array[]::text[]
 when 'file.reserve' then array['title','mime','bytes','sha256'] when 'file.confirm' then array['sha256'] when 'file.release' then array[]::text[] when 'file.withdraw' then array[]::text[]
 when 'proposal.create' then array['region','urgency','hours'] when 'proposal.approve' then array[]::text[] when 'proposal.reject' then array[]::text[] when 'proposal.publish' then array[]::text[] when 'proposal.withdraw' then array[]::text[] else null end;
 select coalesce(array_agg(key),array[]::text[]) into keys from jsonb_object_keys(d) x(key);
 perform eoh_stage_protection_private.require(allowed is not null and cardinality(allowed)=cardinality(keys) and keys<@allowed,'keys');
 perform eoh_stage_protection_private.require(not exists(select 1 from jsonb_each(d) x where case when x.key in('report_consent','publish_consent','authority_confirmed') then jsonb_typeof(x.value)<>'boolean' when x.key in('bytes','hours') then jsonb_typeof(x.value)<>'number' else jsonb_typeof(x.value)<>'string' end),'types');
 if op='case.create' then perform eoh_stage_protection_private.require(target is null and expected is null,'target');
 else perform eoh_stage_protection_private.require(target is not null and expected>=1,'version');end if;
 if op='case.create' then
 perform eoh_stage_protection_private.require(eoh_stage_protection_private.scoped(me,'reporter',d->>'channel'));
 perform eoh_stage_protection_private.require((select count(*) from eoh_stage_protection_private.cases)<40,'quota');
 insert into eoh_stage_protection_private.cases(owner,channel,language,title,details) values(me,d->>'channel',d->>'language',d->>'title',d->>'details') returning * into c;
 rid:=c.id;cid:=c.id;ver:=c.version;st:=c.state;
 elsif op like 'case.%' then
 select * into c from eoh_stage_protection_private.cases where id=target;
 perform eoh_stage_protection_private.require(c.id is not null);
 if op in('case.save','case.submit') then perform eoh_stage_protection_private.require(c.owner=me and eoh_stage_protection_private.scoped(me,'reporter',c.channel));
 elsif op='case.verify' then perform eoh_stage_protection_private.require(eoh_stage_protection_private.assigned(me,c));
 elsif op='case.withdraw' then perform eoh_stage_protection_private.require((c.owner=me and eoh_stage_protection_private.scoped(me,'reporter',c.channel)) or (c.state not in('draft','returned') and eoh_stage_protection_private.scoped(me,'coordinator',c.channel)));
 else perform eoh_stage_protection_private.require(eoh_stage_protection_private.scoped(me,'coordinator',c.channel) and c.state not in('draft','returned'));end if;
 perform eoh_stage_protection_private.require(c.version=expected,'version');
 if op='case.save' then
 perform eoh_stage_protection_private.require(c.state in('draft','returned'),'state');
 update eoh_stage_protection_private.cases set language=d->>'language',title=d->>'title',details=d->>'details',report_consent=false,publish_consent=false,version=version+1 where id=c.id returning * into c;
 elsif op='case.submit' then
 perform eoh_stage_protection_private.require(c.state in('draft','returned') and (d->>'report_consent')::boolean and (c.channel<>'P07' or not(d->>'publish_consent')::boolean) and not exists(select 1 from eoh_stage_protection_private.files z where z.case_id=c.id and (z.state='reserved' or (z.state='confirmed' and not eoh_stage_protection_private.present(z)))),'consent/files/state');
 update eoh_stage_protection_private.cases set state='submitted',report_consent=true,publish_consent=(d->>'publish_consent')::boolean,version=version+1 where id=c.id returning * into c;
 elsif op='case.assign' then
 w:=(d->>'worker')::uuid;perform eoh_stage_protection_private.require(c.state in('submitted','assigned','checked','verified') and w<>me and w<>c.owner and eoh_stage_protection_private.scoped(w,'worker',c.channel),'assignment');
 update eoh_stage_protection_private.cases set state='assigned',worker=w,assignment_until=clock_timestamp()+interval '24 hours',source_code=null,authority_confirmed=false,verified_at=null,verified_by=null,version=version+1 where id=c.id returning * into c;
 update eoh_stage_protection_private.proposals set state='withdrawn',version=version+1 where case_id=c.id and state in('proposed','approved','published');
 elsif op='case.verify' then
 perform eoh_stage_protection_private.require(c.state='assigned' and d->>'source_code'~'^TEST-SOURCE-[0-9]{1,6}$' and (d->>'authority_confirmed')::boolean,'verification');
 update eoh_stage_protection_private.cases set state='checked',source_code=d->>'source_code',authority_confirmed=true,version=version+1 where id=c.id returning * into c;
 elsif op='case.confirm' then
 perform eoh_stage_protection_private.require(c.state='checked' and c.report_consent and c.authority_confirmed and c.source_code is not null and eoh_stage_protection_private.assigned(c.worker,c),'verification');
 update eoh_stage_protection_private.cases set state='verified',verified_at=clock_timestamp(),verified_by=me,version=version+1 where id=c.id returning * into c;
 elsif op in('case.return','case.close','case.withdraw') then
 perform eoh_stage_protection_private.require(case op when 'case.return' then c.state in('submitted','assigned','checked','verified') when 'case.close' then c.state='verified' else c.state not in('closed','withdrawn') end,'state');
 st:=case op when 'case.return' then 'returned' when 'case.close' then 'closed' else 'withdrawn' end;
 update eoh_stage_protection_private.cases set state=st,worker=null,assignment_until=null,source_code=null,authority_confirmed=false,verified_at=null,verified_by=null,publish_consent=false,version=version+1 where id=c.id returning * into c;
 update eoh_stage_protection_private.proposals set state='withdrawn',version=version+1 where case_id=c.id and state in('proposed','approved','published');
 end if;
 rid:=c.id;cid:=c.id;ver:=c.version;st:=c.state;
 elsif op='file.reserve' then
 select * into c from eoh_stage_protection_private.cases where id=target;
 perform eoh_stage_protection_private.require(c.owner=me and eoh_stage_protection_private.scoped(me,'reporter',c.channel));
 perform eoh_stage_protection_private.require(c.version=expected and c.state in('draft','returned') and (select count(*) from eoh_stage_protection_private.files where state<>'released')<4 and (select count(*) from eoh_stage_protection_private.files)<40,'state/quota');
 ext:=case d->>'mime' when 'image/png' then 'png' when 'image/jpeg' then 'jpg' when 'application/pdf' then 'pdf' end;perform eoh_stage_protection_private.require(ext is not null,'mime');
 rid:=gen_random_uuid();
 insert into eoh_stage_protection_private.files(id,case_id,owner,title,mime,bytes,sha256,path) values(rid,c.id,me,d->>'title',d->>'mime',(d->>'bytes')::int,d->>'sha256',me::text||'/'||c.id::text||'/'||rid::text||'.'||ext) returning * into f;
 cid:=c.id;ver:=f.version;st:=f.state;
 elsif op like 'file.%' then
 select * into f from eoh_stage_protection_private.files where id=target;select * into c from eoh_stage_protection_private.cases where id=f.case_id;
 perform eoh_stage_protection_private.require(f.owner=me and c.owner=me and eoh_stage_protection_private.scoped(me,'reporter',c.channel));
 perform eoh_stage_protection_private.require(f.version=expected,'version');
 if op='file.confirm' then perform eoh_stage_protection_private.require(c.state in('draft','returned') and f.state='reserved' and f.expires_at>clock_timestamp() and f.sha256=d->>'sha256' and eoh_stage_protection_private.present(f),'not confirmed');st:='confirmed';
 elsif op='file.release' then perform eoh_stage_protection_private.require(f.state='reserved' and f.expires_at<=clock_timestamp() and not exists(select 1 from storage.objects where bucket_id='eoh-stage-protection-synthetic' and name=f.path),'not releasable');st:='released';
 else perform eoh_stage_protection_private.require(c.state in('draft','returned') and f.state='confirmed','state');st:='withdrawn';end if;
 update eoh_stage_protection_private.files set state=st,version=version+1 where id=f.id returning * into f;
 rid:=f.id;cid:=c.id;ver:=f.version;
 elsif op='proposal.create' then
 select * into c from eoh_stage_protection_private.cases where id=target;
 perform eoh_stage_protection_private.require(eoh_stage_protection_private.assigned(me,c));
 perform eoh_stage_protection_private.require(c.version=expected and c.channel in('P08','P09') and c.state='verified' and c.report_consent and c.publish_consent and c.authority_confirmed and c.verified_at>clock_timestamp()-interval '24 hours' and eoh_stage_protection_private.scoped(c.verified_by,'coordinator',c.channel) and eoh_stage_protection_private.scoped(c.owner,'reporter',c.channel),'state/consent');
 update eoh_stage_protection_private.proposals set state='withdrawn',version=version+1 where case_id=c.id and ((state='published' and expires_at<=clock_timestamp()) or (state in('proposed','approved') and created_at<=clock_timestamp()-interval '24 hours'));
 perform eoh_stage_protection_private.require((select count(*) from eoh_stage_protection_private.proposals)<60,'quota');
 insert into eoh_stage_protection_private.proposals(case_id,author,channel,region,urgency,hours) values(c.id,me,c.channel,d->>'region',d->>'urgency',(d->>'hours')::int) returning * into p;
 cid:=c.id;rid:=p.id;ver:=p.version;st:=p.state;
 elsif op like 'proposal.%' then
 select * into p from eoh_stage_protection_private.proposals where id=target;select * into c from eoh_stage_protection_private.cases where id=p.case_id;
 perform eoh_stage_protection_private.require(p.id is not null and p.author<>me and c.owner<>me and eoh_stage_protection_private.scoped(me,'publisher',p.channel));
 perform eoh_stage_protection_private.require(p.version=expected,'version');
 if op='proposal.withdraw' then perform eoh_stage_protection_private.require(p.state in('proposed','approved','published'),'state');st:='withdrawn';
 elsif op='proposal.reject' then perform eoh_stage_protection_private.require(p.state='proposed','state');st:='rejected';
 else
 perform eoh_stage_protection_private.require(c.state='verified' and c.report_consent and c.publish_consent and c.authority_confirmed and c.verified_at>clock_timestamp()-interval '24 hours' and p.created_at>clock_timestamp()-interval '24 hours' and eoh_stage_protection_private.assigned(p.author,c) and eoh_stage_protection_private.scoped(c.verified_by,'coordinator',c.channel) and eoh_stage_protection_private.scoped(c.owner,'reporter',c.channel),'verification/consent');
 if op='proposal.approve' then perform eoh_stage_protection_private.require(p.state='proposed','state');st:='approved';
 else perform eoh_stage_protection_private.require(p.state='approved' and p.reviewer=me,'state/reviewer');st:='published';end if;end if;
 update eoh_stage_protection_private.proposals set state=st,reviewer=case when st='approved' then me else reviewer end,expires_at=case when st='published' then least(clock_timestamp()+make_interval(hours=>p.hours),c.assignment_until,c.verified_at+interval '24 hours') else expires_at end,version=version+1 where id=p.id returning * into p;
 cid:=c.id;rid:=p.id;ver:=p.version;
 end if;
 perform eoh_stage_protection_private.require(rid is not null and cid is not null and ver is not null,'result');
 insert into eoh_stage_protection_private.events(actor,case_id,op,target) values(me,cid,op,rid);
 result:=jsonb_build_object('id',rid,'version',ver,'state',st);
 if op='file.reserve' then result:=result||jsonb_build_object('path',f.path);end if;
 insert into eoh_stage_protection_private.replays(actor,request,op,target,expected,payload,receipt) values(me,request_id,op,target,expected,d,result);
 return result;
end$$;
create function public.eoh_stage_protection_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_protection_private.snapshot()$$;
create function public.eoh_stage_protection_open(p_id uuid) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_protection_private.open_case(p_id)$$;
create function public.eoh_stage_protection_change(p_op text,p_id uuid,p_expected int,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_protection_private.change(p_op,p_id,p_expected,p_request,p_data)$$;
create function public.eoh_stage_protection_read(p_channel text) returns jsonb language sql stable security invoker set search_path='' as $$select eoh_stage_protection_private.read_public(p_channel)$$;
revoke all on all functions in schema eoh_stage_protection_private from public,anon,authenticated,service_role;
revoke all on function public.eoh_stage_protection_snapshot(),public.eoh_stage_protection_open(uuid),public.eoh_stage_protection_change(text,uuid,int,uuid,jsonb),public.eoh_stage_protection_read(text) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_protection_private.snapshot(),eoh_stage_protection_private.open_case(uuid),eoh_stage_protection_private.change(text,uuid,int,uuid,jsonb),eoh_stage_protection_private.can_upload(text,text),public.eoh_stage_protection_snapshot(),public.eoh_stage_protection_open(uuid),public.eoh_stage_protection_change(text,uuid,int,uuid,jsonb) to authenticated;
grant execute on function eoh_stage_protection_private.read_public(text),public.eoh_stage_protection_read(text) to anon,authenticated;
commit;
