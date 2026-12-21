-- P10–P15, additive synthetic Academy workflow. Shared P10–P12 content and storage are reused read-only.
begin;
do $$begin
 if exists(select 1 from pg_namespace where nspname='eoh_stage_academy_private')
 or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_academy_%')
 or to_regclass('eoh_stage_shared_private.items') is null then raise exception 'academy collision or missing shared editor'; end if;
end$$;
create schema eoh_stage_academy_private;
revoke all on schema eoh_stage_academy_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_academy_private to anon,authenticated;
create table eoh_stage_academy_private.roles(
 actor uuid primary key, role text not null check(role in('admin','instructor','student','registrar')),
 active boolean not null default true, synthetic_only boolean not null default true check(synthetic_only));
create table eoh_stage_academy_private.programs(
 id uuid primary key default gen_random_uuid(), catalog uuid not null unique, catalog_version integer not null check(catalog_version>0),
 instructor uuid not null references eoh_stage_academy_private.roles(actor), weeks integer not null check(weeks between 1 and 52),
 capacity integer not null check(capacity between 1 and 12), prerequisites text not null check(char_length(prerequisites)<=500),
 start_date date not null, state text not null default 'draft' check(state in('draft','open','closed','archived')), version integer not null default 1 check(version>0));
create index academy_program_instructor on eoh_stage_academy_private.programs(instructor);
create table eoh_stage_academy_private.links(
 id uuid primary key default gen_random_uuid(), program uuid not null references eoh_stage_academy_private.programs(id),
 item uuid not null, item_version integer not null check(item_version>0), channel text not null check(channel in('P10','P11','P12')),
 week integer not null check(week between 0 and 52), language text not null check(eoh_stage_shared_private.lang(language)),
 kind text not null check(kind in('catalog','reading','video','audio','subtitle','transcript','recording')),
 duration_seconds integer not null default 0 check(duration_seconds between 0 and 14400),
 state text not null default 'linked' check(state in('linked','withdrawn')), version integer not null default 1,
 check((channel='P10' and week=0 and kind='catalog') or (channel='P11' and week>0 and kind='reading') or (channel='P12' and week>0 and kind in('video','audio','subtitle','transcript','recording'))));
create unique index academy_link_current on eoh_stage_academy_private.links(program,week,language,kind) where state='linked';
create table eoh_stage_academy_private.enrollments(
 id uuid primary key default gen_random_uuid(), program uuid not null references eoh_stage_academy_private.programs(id),
 student uuid not null references eoh_stage_academy_private.roles(actor),
 state text not null default 'requested' check(state in('requested','active','rejected','withdrawn','completed')),
 version integer not null default 1, unique(program,student));
create index academy_enrollment_student on eoh_stage_academy_private.enrollments(student);
create table eoh_stage_academy_private.assignments(
 id uuid primary key default gen_random_uuid(), program uuid not null references eoh_stage_academy_private.programs(id),
 week integer not null check(week between 1 and 52), title text not null check(char_length(title) between 1 and 120),
 prompt text not null check(char_length(prompt) between 1 and 2000),
 answer_key text not null check(char_length(answer_key) between 1 and 2000),
 kind text not null check(kind in('assignment','quiz','exam')), version integer not null default 1);
create index academy_assignment_program on eoh_stage_academy_private.assignments(program);
create table eoh_stage_academy_private.submissions(
 id uuid primary key default gen_random_uuid(), enrollment uuid not null references eoh_stage_academy_private.enrollments(id),
 assignment uuid not null references eoh_stage_academy_private.assignments(id), answer text not null check(char_length(answer) between 1 and 4000),
 state text not null default 'submitted' check(state in('submitted','returned','graded')), score integer check(score between 0 and 100),
 feedback text not null default '' check(char_length(feedback)<=1000), version integer not null default 1,
 unique(enrollment,assignment), check((state='graded')=(score is not null)));
create index academy_submission_assignment on eoh_stage_academy_private.submissions(assignment);
create table eoh_stage_academy_private.sessions(
 id uuid primary key default gen_random_uuid(), program uuid not null references eoh_stage_academy_private.programs(id),
 week integer not null check(week between 1 and 52), title text not null check(char_length(title) between 1 and 120),
 starts_at timestamptz not null, minutes integer not null check(minutes between 15 and 120), notes text not null default '' check(char_length(notes)<=1000),
 state text not null default 'planned' check(state in('planned','cancelled','ended')),
 recording_consent boolean not null default false, recording_link uuid references eoh_stage_academy_private.links(id), version integer not null default 1,
 check(recording_link is null or recording_consent and state='ended'));
create index academy_session_program on eoh_stage_academy_private.sessions(program);
create index academy_session_recording on eoh_stage_academy_private.sessions(recording_link);
create table eoh_stage_academy_private.certificates(
 id uuid primary key default gen_random_uuid(), enrollment uuid not null unique references eoh_stage_academy_private.enrollments(id),
 code uuid not null unique default gen_random_uuid(), issuer uuid not null references eoh_stage_academy_private.roles(actor),
 mean_score integer not null check(mean_score between 70 and 100), state text not null default 'test_issued' check(state in('test_issued','revoked')),
 issued_at timestamptz not null default clock_timestamp(), version integer not null default 1);
create index academy_certificate_issuer on eoh_stage_academy_private.certificates(issuer);
create table eoh_stage_academy_private.events(
 id bigint generated always as identity primary key,actor uuid not null references eoh_stage_academy_private.roles(actor),
 op text not null,target uuid not null,version integer not null,at timestamptz not null default clock_timestamp());
create index academy_event_actor on eoh_stage_academy_private.events(actor);
create table eoh_stage_academy_private.replays(
 actor uuid not null references eoh_stage_academy_private.roles(actor), request uuid not null, op text not null, target uuid, expected integer,
 payload jsonb not null, receipt jsonb not null, primary key(actor,request));
do $$declare t text;begin
 foreach t in array array['roles','programs','links','enrollments','assignments','submissions','sessions','certificates','events','replays'] loop
 execute format('alter table eoh_stage_academy_private.%I enable row level security',t);
 execute format('revoke all on eoh_stage_academy_private.%I from public,anon,authenticated,service_role',t);
 execute format('create policy academy_default_deny on eoh_stage_academy_private.%I for all to public using(false) with check(false)',t);
 end loop;
end$$;
create function eoh_stage_academy_private.need(ok boolean) returns void language plpgsql immutable set search_path='' as $$
begin if ok is distinct from true then raise exception 'academy denied or invalid transition' using errcode='42501';end if;end$$;
create function eoh_stage_academy_private.role_of(a uuid) returns text language sql stable set search_path='' as $$
 select role from eoh_stage_academy_private.roles where actor=a and active and synthetic_only
$$;
-- Never return storage paths, private shared editorial history, credentials or answer keys through this adapter.
create function eoh_stage_academy_private.content(i uuid,v integer,c text) returns jsonb language sql stable set search_path='' as $$
 select case when c='P10' then jsonb_build_object('title',s.published->>'title','body',s.published->>'body','language',s.published->>'language','assets',s.published->'assets')
 else jsonb_build_object('title',s.submitted->>'title','body',s.submitted->>'body','language',s.submitted->>'language','assets',s.submitted->'assets') end
 from eoh_stage_shared_private.items s
 where s.id=i and s.channel=c and eoh_stage_shared_private.scoped(s.owner,'editor',c)
 and ((c='P10' and s.published is not null and (s.published->>'version')::integer=v)
 or (c in('P11','P12') and s.state='ready' and s.version=v and s.submitted is not null))
 and eoh_stage_shared_private.valid_assets(s.owner,c,case when c='P10' then array(select x::uuid from jsonb_array_elements_text(s.published->'asset_ids') x) else s.assets end)
$$;
create function eoh_stage_academy_private.catalog_ok(p eoh_stage_academy_private.programs) returns boolean language sql stable set search_path='' as $$
 select eoh_stage_academy_private.content((p).catalog,(p).catalog_version,'P10') is not null
$$;
create function eoh_stage_academy_private.score(e uuid,p uuid) returns integer language sql stable set search_path='' as $$
 select case when count(a.id)>0 and count(s.score)=count(a.id) and min(s.score)>=70 then floor(avg(s.score))::integer else null end
 from eoh_stage_academy_private.assignments a left join eoh_stage_academy_private.submissions s on s.assignment=a.id and s.enrollment=e and s.state='graded' where a.program=p
$$;
create function eoh_stage_academy_private.snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid(); r text:=eoh_stage_academy_private.role_of(me);
begin
 perform eoh_stage_academy_private.need(r is not null);
 return jsonb_build_object('actor',me,'role',r,
 'instructors',case when r='admin' then coalesce((select jsonb_agg(actor order by actor) from eoh_stage_academy_private.roles where role='instructor' and active and synthetic_only),'[]') else '[]'::jsonb end,
 'content_pool',case when r in('admin','instructor') then coalesce((select jsonb_agg(jsonb_build_object('id',i.id,'version',v,'channel',i.channel,'title',c->>'title','language',c->>'language') order by i.id) from eoh_stage_shared_private.items i cross join lateral (select case when i.channel='P10' then (i.published->>'version')::integer else i.version end v) z cross join lateral (select eoh_stage_academy_private.content(i.id,z.v,i.channel) c) y where i.channel in('P10','P11','P12') and y.c is not null),'[]') else '[]'::jsonb end,
 'programs',coalesce((select jsonb_agg(to_jsonb(p)||jsonb_build_object('catalog_content',eoh_stage_academy_private.content(p.catalog,p.catalog_version,'P10')) order by p.id) from eoh_stage_academy_private.programs p where r in('admin','registrar') or r='instructor' and p.instructor=me or r='student' and ((p.state='open' and eoh_stage_academy_private.catalog_ok(p)) or exists(select 1 from eoh_stage_academy_private.enrollments e where e.program=p.id and e.student=me))),'[]'),
 'links',coalesce((select jsonb_agg(to_jsonb(l)||jsonb_build_object('content',eoh_stage_academy_private.content(l.item,l.item_version,l.channel)) order by l.week,l.id) from eoh_stage_academy_private.links l join eoh_stage_academy_private.programs p on p.id=l.program where r='admin' or r='instructor' and p.instructor=me or r='student' and l.state='linked' and eoh_stage_academy_private.catalog_ok(p) and eoh_stage_academy_private.content(l.item,l.item_version,l.channel) is not null and (l.kind<>'recording' or exists(select 1 from eoh_stage_academy_private.sessions ss where ss.recording_link=l.id and ss.state='ended' and ss.recording_consent)) and exists(select 1 from eoh_stage_academy_private.enrollments e where e.program=p.id and e.student=me and e.state in('active','completed'))),'[]'),
 'enrollments',coalesce((select jsonb_agg(to_jsonb(e)||jsonb_build_object('mean_score',case when e.state='completed' then eoh_stage_academy_private.score(e.id,p.id) end) order by e.id) from eoh_stage_academy_private.enrollments e join eoh_stage_academy_private.programs p on p.id=e.program where r in('admin','registrar') or r='instructor' and p.instructor=me or r='student' and e.student=me),'[]'),
 'assignments',coalesce((select jsonb_agg(case when r='instructor' then to_jsonb(a) else to_jsonb(a)-'answer_key' end order by a.week,a.id) from eoh_stage_academy_private.assignments a join eoh_stage_academy_private.programs p on p.id=a.program where r='instructor' and p.instructor=me or r='student' and eoh_stage_academy_private.catalog_ok(p) and exists(select 1 from eoh_stage_academy_private.enrollments e where e.program=p.id and e.student=me and e.state in('active','completed'))),'[]'),
 'submissions',coalesce((select jsonb_agg(to_jsonb(s) order by s.id) from eoh_stage_academy_private.submissions s join eoh_stage_academy_private.enrollments e on e.id=s.enrollment join eoh_stage_academy_private.programs p on p.id=e.program where r='instructor' and p.instructor=me or r='student' and e.student=me),'[]'),
 'sessions',coalesce((select jsonb_agg((to_jsonb(s)-'recording_link')||jsonb_build_object('recording_link',case when exists(select 1 from eoh_stage_academy_private.links ll where ll.id=s.recording_link and ll.state='linked' and eoh_stage_academy_private.content(ll.item,ll.item_version,ll.channel) is not null) then s.recording_link end) order by s.starts_at,s.id) from eoh_stage_academy_private.sessions s join eoh_stage_academy_private.programs p on p.id=s.program where r='admin' or r='instructor' and p.instructor=me or r='student' and eoh_stage_academy_private.catalog_ok(p) and exists(select 1 from eoh_stage_academy_private.enrollments e where e.program=p.id and e.student=me and e.state in('active','completed'))),'[]'),
 'certificates',coalesce((select jsonb_agg(to_jsonb(c) order by c.id) from eoh_stage_academy_private.certificates c join eoh_stage_academy_private.enrollments e on e.id=c.enrollment where r='registrar' or r='student' and e.student=me),'[]'));
end$$;
create function eoh_stage_academy_private.change(op text,target uuid,expected integer,request_id uuid,d jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid(); r text:=eoh_stage_academy_private.role_of(me); keys text[]; old eoh_stage_academy_private.replays;
p eoh_stage_academy_private.programs;l eoh_stage_academy_private.links;e eoh_stage_academy_private.enrollments;
a eoh_stage_academy_private.assignments;s eoh_stage_academy_private.submissions;t eoh_stage_academy_private.sessions;c eoh_stage_academy_private.certificates;
rid uuid; v integer; st text; res jsonb; ct jsonb; n integer; ch text; k text; wk integer;
begin
 perform eoh_stage_academy_private.need(r is not null and request_id is not null and jsonb_typeof(d)='object' and pg_column_size(d)<=16000);
 keys:=case op
 when 'program.create' then array['catalog','catalog_version','instructor','weeks','capacity','prerequisites','start_date']
 when 'program.save' then array['catalog','catalog_version','instructor','weeks','capacity','prerequisites','start_date'] when 'program.refresh_catalog' then array['catalog_version'] when 'program.open' then '{}' when 'program.close' then '{}' when 'program.archive' then '{}'
 when 'link.add' then array['item','item_version','channel','week','kind','duration_seconds'] when 'link.withdraw' then '{}'
 when 'enrollment.request' then '{}' when 'enrollment.approve' then '{}' when 'enrollment.reject' then '{}' when 'enrollment.withdraw' then '{}' when 'enrollment.complete' then '{}'
 when 'assignment.create' then array['week','title','prompt','answer_key','kind']
 when 'submission.send' then array['enrollment','answer'] when 'submission.resubmit' then array['answer']
 when 'submission.grade' then array['score','feedback'] when 'submission.return' then array['feedback']
 when 'session.plan' then array['week','title','starts_at','minutes','notes'] when 'session.cancel' then '{}' when 'session.end' then array['recording_consent']
 when 'session.recording' then array['link'] when 'session.remove_recording' then '{}'
 when 'certificate.issue' then '{}' when 'certificate.revoke' then '{}' end;
 perform eoh_stage_academy_private.need(keys is not null and d ?& keys and (select count(*) from jsonb_object_keys(d))=cardinality(keys));
 perform eoh_stage_academy_private.need(not exists(select 1 from jsonb_each(d) j where jsonb_typeof(j.value)<>case when j.key in('catalog_version','weeks','capacity','item_version','week','duration_seconds','score','minutes') then 'number' when j.key='recording_consent' then 'boolean' else 'string' end));
 perform eoh_stage_academy_private.need(case when op='program.create' then target is null and expected is null else target is not null and expected is not null and expected>0 end);
 -- Serialize small synthetic pilot state transitions; bounded quotas; no external calls inside mutations.
 perform pg_advisory_xact_lock(1092847,15);
 perform eoh_stage_academy_private.need(eoh_stage_academy_private.role_of(me)=r);
 select * into old from eoh_stage_academy_private.replays where actor=me and request=request_id;
 if found then
   perform eoh_stage_academy_private.need(old.op=op and old.target is not distinct from target and old.expected is not distinct from expected and old.payload=d);
   return old.receipt;
 end if;
 perform eoh_stage_academy_private.need((select count(*) from eoh_stage_academy_private.events)<2000);
 if op='program.create' then
 perform eoh_stage_academy_private.need(r='admin' and (select count(*) from eoh_stage_academy_private.programs)<16 and eoh_stage_academy_private.role_of((d->>'instructor')::uuid)='instructor'
 and eoh_stage_academy_private.content((d->>'catalog')::uuid,(d->>'catalog_version')::integer,'P10') is not null);
 insert into eoh_stage_academy_private.programs(catalog,catalog_version,instructor,weeks,capacity,prerequisites,start_date)
 values((d->>'catalog')::uuid,(d->>'catalog_version')::integer,(d->>'instructor')::uuid,(d->>'weeks')::integer,(d->>'capacity')::integer,d->>'prerequisites',(d->>'start_date')::date) returning * into p;
 rid:=p.id;v:=p.version;st:=p.state;
 elsif op in('program.save','program.refresh_catalog','program.open','program.close','program.archive','link.add','assignment.create','enrollment.request','session.plan') then
 select * into p from eoh_stage_academy_private.programs where id=target;
 perform eoh_stage_academy_private.need(p.id is not null and p.version=expected and p.state<>'archived');
 if op='program.save' then
 perform eoh_stage_academy_private.need(r='admin' and p.state='draft' and eoh_stage_academy_private.role_of((d->>'instructor')::uuid)='instructor' and eoh_stage_academy_private.content((d->>'catalog')::uuid,(d->>'catalog_version')::integer,'P10') is not null
 and not exists(select 1 from eoh_stage_academy_private.links ll where ll.program=p.id and ll.week>(d->>'weeks')::integer)
 and not exists(select 1 from eoh_stage_academy_private.assignments aa where aa.program=p.id and aa.week>(d->>'weeks')::integer)
 and not exists(select 1 from eoh_stage_academy_private.sessions ss where ss.program=p.id and ss.week>(d->>'weeks')::integer));
 update eoh_stage_academy_private.programs set catalog=(d->>'catalog')::uuid,catalog_version=(d->>'catalog_version')::integer,instructor=(d->>'instructor')::uuid,weeks=(d->>'weeks')::integer,capacity=(d->>'capacity')::integer,prerequisites=d->>'prerequisites',start_date=(d->>'start_date')::date,version=version+1 where id=p.id returning * into p;
 elsif op='program.refresh_catalog' then
 perform eoh_stage_academy_private.need(r='admin' and eoh_stage_academy_private.content(p.catalog,(d->>'catalog_version')::integer,'P10') is not null);
 update eoh_stage_academy_private.programs set catalog_version=(d->>'catalog_version')::integer,version=version+1 where id=p.id returning * into p;
 elsif op='program.open' then
 perform eoh_stage_academy_private.need(r='admin' AND p.state='draft' AND eoh_stage_academy_private.catalog_ok(p) and eoh_stage_academy_private.role_of(p.instructor)='instructor'
 and (select count(*) from eoh_stage_academy_private.programs q where q.state='open' or q.state='closed' and exists(select 1 from eoh_stage_academy_private.enrollments ee where ee.program=q.id and ee.state in('requested','active')))<2
 and exists(select 1 from eoh_stage_academy_private.links q where q.program=p.id and q.kind='reading' and q.state='linked' and eoh_stage_academy_private.content(q.item,q.item_version,q.channel) is not null)
 and exists(select 1 from eoh_stage_academy_private.assignments q where q.program=p.id));
 update eoh_stage_academy_private.programs set state='open',version=version+1 where id=p.id returning * into p;
 elsif op='program.close' then
 perform eoh_stage_academy_private.need(r='admin' and p.state='open');
 update eoh_stage_academy_private.programs set state='closed',version=version+1 where id=p.id returning * into p;
 elsif op='program.archive' then
 perform eoh_stage_academy_private.need(r='admin' and p.state in('draft','closed') and not exists(select 1 from eoh_stage_academy_private.enrollments ee where ee.program=p.id and ee.state in('requested','active')));
 update eoh_stage_academy_private.programs set state='archived',version=version+1 where id=p.id returning * into p;
 elsif op='link.add' then
 k:=d->>'kind';ch:=d->>'channel';wk:=(d->>'week')::integer;
 perform eoh_stage_academy_private.need((r='admin' or r='instructor' and p.instructor=me) and eoh_stage_academy_private.catalog_ok(p) and p.state in('draft','open','closed') and wk between 0 and p.weeks and (select count(*) from eoh_stage_academy_private.links)<96);
 ct:=eoh_stage_academy_private.content((d->>'item')::uuid,(d->>'item_version')::integer,ch);
 perform eoh_stage_academy_private.need(ct is not null and ch in('P10','P11','P12') and case k
 when 'video' then exists(select 1 from jsonb_array_elements(ct->'assets') j where j->>'mime'='video/mp4') and (d->>'duration_seconds')::integer>0
 when 'recording' then exists(select 1 from jsonb_array_elements(ct->'assets') j where j->>'mime'='video/mp4') and (d->>'duration_seconds')::integer>0
 when 'audio' then exists(select 1 from jsonb_array_elements(ct->'assets') j where j->>'mime'='audio/mpeg') and (d->>'duration_seconds')::integer>0
 when 'subtitle' then exists(select 1 from jsonb_array_elements(ct->'assets') j where j->>'mime'='text/vtt') and (d->>'duration_seconds')::integer=0
 else (d->>'duration_seconds')::integer=0 end);
 insert into eoh_stage_academy_private.links(program,item,item_version,channel,week,language,kind,duration_seconds)
 values(p.id,(d->>'item')::uuid,(d->>'item_version')::integer,ch,wk,ct->>'language',k,(d->>'duration_seconds')::integer) returning * into l;
 rid:=l.id;v:=l.version;st:=l.state;
 elsif op='assignment.create' then
 perform eoh_stage_academy_private.need(r='instructor' and p.instructor=me and p.state='draft' and (d->>'week')::integer between 1 and p.weeks and (select count(*) from eoh_stage_academy_private.assignments)<64
 and eoh_stage_shared_private.valid_text(d->>'title',120) and eoh_stage_shared_private.valid_text(d->>'prompt',2000) and eoh_stage_shared_private.valid_text(d->>'answer_key',2000));
 insert into eoh_stage_academy_private.assignments(program,week,title,prompt,answer_key,kind)
 values(p.id,(d->>'week')::integer,d->>'title',d->>'prompt',d->>'answer_key',d->>'kind') returning * into a;
 rid:=a.id;v:=a.version;st:='configured';
 elsif op='enrollment.request' then
 perform eoh_stage_academy_private.need(r='student' and p.state='open' and eoh_stage_academy_private.catalog_ok(p) and (select count(*) from eoh_stage_academy_private.enrollments)<72);
 insert into eoh_stage_academy_private.enrollments(program,student) values(p.id,me) returning * into e;
 rid:=e.id;v:=e.version;st:=e.state;
 elsif op='session.plan' then
 perform eoh_stage_academy_private.need(r='instructor' and p.instructor=me and eoh_stage_academy_private.catalog_ok(p) and (d->>'week')::integer between 1 and p.weeks and eoh_stage_shared_private.valid_text(d->>'title',120) and (select count(*) from eoh_stage_academy_private.sessions)<64
 and (d->>'starts_at')::timestamptz>clock_timestamp() and (d->>'starts_at')::timestamptz<clock_timestamp()+interval '365 days');
 -- 16 hours/month capacity across scheduled synthetic sessions, UTC month. No room creation.
 perform eoh_stage_academy_private.need(not exists(select 1 from eoh_stage_academy_private.sessions ss join eoh_stage_academy_private.programs pp on pp.id=ss.program where pp.instructor=me and ss.state='planned' and ss.starts_at < (d->>'starts_at')::timestamptz + make_interval(mins=>(d->>'minutes')::integer) and ss.starts_at+make_interval(mins=>ss.minutes) > (d->>'starts_at')::timestamptz));
 perform eoh_stage_academy_private.need(coalesce((select sum(minutes) from eoh_stage_academy_private.sessions ss where ss.state<>'cancelled' and date_trunc('month',ss.starts_at at time zone 'UTC')=date_trunc('month',(d->>'starts_at')::timestamptz at time zone 'UTC')),0)+(d->>'minutes')::integer<=960);
 insert into eoh_stage_academy_private.sessions(program,week,title,starts_at,minutes,notes) values(p.id,(d->>'week')::integer,d->>'title',(d->>'starts_at')::timestamptz,(d->>'minutes')::integer,d->>'notes') returning * into t;
 rid:=t.id;v:=t.version;st:=t.state;
 end if;
 if op like 'program.%' then rid:=p.id;v:=p.version;st:=p.state;end if;
 elsif op='link.withdraw' then
 select * into l from eoh_stage_academy_private.links where id=target;
 select * into p from eoh_stage_academy_private.programs where id=l.program;
 perform eoh_stage_academy_private.need((r='admin' or r='instructor' and p.instructor=me) and l.version=expected and l.state='linked');
 update eoh_stage_academy_private.links set state='withdrawn',version=version+1 where id=l.id returning * into l;
 rid:=l.id;v:=l.version;st:=l.state;
 elsif op like 'enrollment.%' or op='certificate.issue' then
 select * into e from eoh_stage_academy_private.enrollments where id=target;
 select * into p from eoh_stage_academy_private.programs where id=e.program;
 perform eoh_stage_academy_private.need(e.id is not null and e.version=expected);
 if op='enrollment.approve' then
 perform eoh_stage_academy_private.need(r='admin' and e.state='requested' and p.state='open' and eoh_stage_academy_private.role_of(e.student)='student' and eoh_stage_academy_private.catalog_ok(p)
 and (select count(*) from eoh_stage_academy_private.enrollments ee where ee.program=p.id and ee.state in('active','completed'))<p.capacity);
 st:='active';
 elsif op='enrollment.reject' then perform eoh_stage_academy_private.need(r='admin' and e.state='requested');st:='rejected';
 elsif op='enrollment.withdraw' then perform eoh_stage_academy_private.need((r='admin' or r='student' and e.student=me) and e.state in('requested','active'));st:='withdrawn';
 elsif op='enrollment.complete' then perform eoh_stage_academy_private.need(r='instructor' and p.instructor=me and e.state='active' and eoh_stage_academy_private.catalog_ok(p) and eoh_stage_academy_private.score(e.id,p.id) is not null);st:='completed';
 elsif op='certificate.issue' then
 n:=eoh_stage_academy_private.score(e.id,p.id);
 perform eoh_stage_academy_private.need(r='registrar' and e.state='completed' and n is not null and not exists(select 1 from eoh_stage_academy_private.certificates cc where cc.enrollment=e.id));
 insert into eoh_stage_academy_private.certificates(enrollment,issuer,mean_score) values(e.id,me,n) returning * into c;
 rid:=c.id;v:=c.version;st:=c.state;
 end if;
 if op<>'certificate.issue' then update eoh_stage_academy_private.enrollments set state=st,version=version+1 where id=e.id returning * into e;rid:=e.id;v:=e.version;end if;
 elsif op='submission.send' then
 select * into a from eoh_stage_academy_private.assignments where id=target;
 select * into e from eoh_stage_academy_private.enrollments where id=(d->>'enrollment')::uuid;
 select * into p from eoh_stage_academy_private.programs where id=e.program;
 perform eoh_stage_academy_private.need(r='student' and e.student=me and e.state='active' and a.program=e.program and a.version=expected and eoh_stage_academy_private.catalog_ok(p) and eoh_stage_shared_private.valid_text(d->>'answer',4000) and (select count(*) from eoh_stage_academy_private.submissions)<768);
 insert into eoh_stage_academy_private.submissions(enrollment,assignment,answer) values(e.id,a.id,d->>'answer') returning * into s;rid:=s.id;v:=s.version;st:=s.state;
 elsif op in('submission.resubmit','submission.grade','submission.return') then
 select * into s from eoh_stage_academy_private.submissions where id=target;
 select * into e from eoh_stage_academy_private.enrollments where id=s.enrollment;
 select * into p from eoh_stage_academy_private.programs where id=e.program;
 perform eoh_stage_academy_private.need(s.version=expected and e.state='active' and eoh_stage_academy_private.catalog_ok(p));
 if op='submission.resubmit' then
 perform eoh_stage_academy_private.need(r='student' and e.student=me and s.state='returned' and eoh_stage_shared_private.valid_text(d->>'answer',4000));
 update eoh_stage_academy_private.submissions set state='submitted',answer=d->>'answer',score=null,feedback='',version=version+1 where id=s.id returning * into s;
 else
 perform eoh_stage_academy_private.need(r='instructor' and p.instructor=me and (s.state='submitted' or op='submission.return' and s.state='graded') and eoh_stage_shared_private.valid_text(d->>'feedback',1000));
 update eoh_stage_academy_private.submissions set state=case when op='submission.grade' then 'graded' else 'returned' end,score=case when op='submission.grade' then (d->>'score')::integer end,feedback=d->>'feedback',version=version+1 where id=s.id returning * into s;
 end if;
 rid:=s.id;v:=s.version;st:=s.state;
 elsif op like 'session.%' then
 select * into t from eoh_stage_academy_private.sessions where id=target;
 select * into p from eoh_stage_academy_private.programs where id=t.program;
 perform eoh_stage_academy_private.need(r='instructor' and p.instructor=me and t.version=expected);
 if op='session.cancel' then perform eoh_stage_academy_private.need(t.state='planned');update eoh_stage_academy_private.sessions set state='cancelled',version=version+1 where id=t.id returning * into t;
 elsif op='session.end' then
 perform eoh_stage_academy_private.need(t.state='planned' and clock_timestamp()>=t.starts_at + make_interval(mins=>t.minutes) and jsonb_typeof(d->'recording_consent')='boolean');
 update eoh_stage_academy_private.sessions set state='ended',recording_consent=(d->>'recording_consent')::boolean,version=version+1 where id=t.id returning * into t;
 elsif op='session.recording' then
 select * into l from eoh_stage_academy_private.links where id=(d->>'link')::uuid;
 perform eoh_stage_academy_private.need(t.state='ended' and t.recording_consent and l.program=t.program and l.week=t.week and l.kind='recording' and l.state='linked' and eoh_stage_academy_private.content(l.item,l.item_version,l.channel) is not null);
 update eoh_stage_academy_private.sessions set recording_link=l.id,version=version+1 where id=t.id returning * into t;
 elsif op='session.remove_recording' then
 perform eoh_stage_academy_private.need(t.recording_link is not null);
 update eoh_stage_academy_private.sessions set recording_link=null,recording_consent=false,version=version+1 where id=t.id returning * into t;
 end if;
 rid:=t.id;v:=t.version;st:=t.state;
 elsif op='certificate.revoke' then
 select * into c from eoh_stage_academy_private.certificates where id=target;
 perform eoh_stage_academy_private.need(r='registrar' and c.state='test_issued' and c.version=expected);
 update eoh_stage_academy_private.certificates set state='revoked',version=version+1 where id=c.id returning * into c;
 rid:=c.id;v:=c.version;st:=c.state;
 end if;
 perform eoh_stage_academy_private.need(rid is not null and v is not null and st is not null);
 res:=jsonb_build_object('id',rid,'version',v,'state',st);
 insert into eoh_stage_academy_private.events(actor,op,target,version) values(me,op,rid,v);
 insert into eoh_stage_academy_private.replays(actor,request,op,target,expected,payload,receipt) values(me,request_id,op,target,expected,d,res);
 return res;
end$$;
-- Test verification returns no name, student ID, program, grades or issuer. Never a real certificate.
create function eoh_stage_academy_private.verify(p_code uuid) returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('synthetic',true,'status',coalesce((select state from eoh_stage_academy_private.certificates where code=p_code),'not_found'))
$$;
create function public.eoh_stage_academy_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$ select eoh_stage_academy_private.snapshot() $$;
create function public.eoh_stage_academy_change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$ select eoh_stage_academy_private.change(p_op,p_id,p_expected,p_request,p_data) $$;
create function public.eoh_stage_academy_verify(p_code uuid) returns jsonb language sql stable security invoker set search_path='' as $$ select eoh_stage_academy_private.verify(p_code) $$;
revoke all on all functions in schema eoh_stage_academy_private from public,anon,authenticated,service_role;
revoke all on function public.eoh_stage_academy_snapshot(),public.eoh_stage_academy_change(text,uuid,integer,uuid,jsonb),public.eoh_stage_academy_verify(uuid) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_academy_private.snapshot(),public.eoh_stage_academy_snapshot(),eoh_stage_academy_private.change(text,uuid,integer,uuid,jsonb),public.eoh_stage_academy_change(text,uuid,integer,uuid,jsonb) to authenticated;
grant execute on function eoh_stage_academy_private.verify(uuid),public.eoh_stage_academy_verify(uuid) to anon,authenticated;
commit;
