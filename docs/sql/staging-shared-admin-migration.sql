-- P36–P38 only; isolated synthetic staging. No existing table/policy or Auth changes.
begin;
do $$begin
 if exists(select 1 from pg_namespace where nspname='eoh_stage_shared_private')
 or exists(select 1 from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname like 'eoh_stage_shared_%')
 or exists(select 1 from storage.buckets where id='eoh-stage-shared-synthetic')
 or exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname like 'eoh_stage_shared_%') then raise exception 'shared collision';end if;
 if (select relrowsecurity from pg_class where oid='storage.objects'::regclass) is not true then raise exception 'Storage RLS required';end if;
end$$;
create schema eoh_stage_shared_private;
revoke all on schema eoh_stage_shared_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_shared_private to authenticated,anon;
create function eoh_stage_shared_private.mode(c text) returns text language sql immutable set search_path='' as $$
 select case when c in('P10','P16','P23','P24','P25','P31','P35') then 'public' when c in('P17','P19','P21') then 'handoff' when c in('P11','P12') then 'restricted' end
$$;
create function eoh_stage_shared_private.valid_text(v text,n integer) returns boolean language sql immutable set search_path='' as $$
 select coalesce(char_length(v) between 1 and n and v~'[^[:space:]]' and regexp_replace(v,E'[\n\r\t]','','g') !~ '[[:cntrl:]]',false)
$$;
create function eoh_stage_shared_private.lang(v text) returns boolean language sql immutable set search_path='' as $$ select coalesce(v in('tr','en','de','fr','es','pt','ru','zh','ar'),false) $$;
create table eoh_stage_shared_private.roles(
 actor uuid primary key,role text not null check(role in('editor','publisher','identity_admin','member')),scopes text[] not null default '{}' check(scopes <@ array['P10','P11','P12','P16','P17','P19','P21','P23','P24','P25','P31','P35']::text[] and cardinality(scopes)<=12),active boolean not null default true,synthetic_only boolean not null default true check(synthetic_only),check(role in('editor','publisher') or cardinality(scopes)=0));
create table eoh_stage_shared_private.categories(
 id uuid primary key default gen_random_uuid(),channel text not null check(eoh_stage_shared_private.mode(channel) is not null),language text not null check(eoh_stage_shared_private.lang(language)),label text not null check(eoh_stage_shared_private.valid_text(label,70)),active boolean not null default true,version integer not null default 1 check(version>0));
create unique index shared_category_unique on eoh_stage_shared_private.categories(channel,language,lower(label)) where active;
create table eoh_stage_shared_private.media(
 id uuid primary key default gen_random_uuid(),owner uuid not null references eoh_stage_shared_private.roles(actor),channel text check(channel is null or eoh_stage_shared_private.mode(channel) is not null),purpose text not null check(purpose in('content','avatar')),
 title text not null check(eoh_stage_shared_private.valid_text(title,120)),mime text not null check(mime in('image/png','image/jpeg','image/webp','application/pdf','text/plain','audio/mpeg','video/mp4','text/vtt')),
 bytes integer not null check(bytes between 4 and 1048576),sha256 text not null check(sha256~'^[0-9a-f]{64}$'),path text not null unique,
 state text not null default 'reserved' check(state in('reserved','confirmed','withdrawn','released')),expires_at timestamptz not null default(clock_timestamp()+interval '20 minutes'),version integer not null default 1 check(version>0),
 check((purpose='avatar' and channel is null and mime in('image/png','image/jpeg','image/webp') and bytes<=262144) or (purpose='content' and channel is not null and bytes<=case when mime in('audio/mpeg','video/mp4') then 1048576 when mime in('text/plain','text/vtt') then 131072 else 524288 end)));
create index shared_media_owner on eoh_stage_shared_private.media(owner);
create table eoh_stage_shared_private.items(
 id uuid primary key default gen_random_uuid(),owner uuid not null references eoh_stage_shared_private.roles(actor),channel text not null check(eoh_stage_shared_private.mode(channel) is not null),category uuid not null references eoh_stage_shared_private.categories(id),
 language text not null check(eoh_stage_shared_private.lang(language)),title text not null check(eoh_stage_shared_private.valid_text(title,120)),body text not null check(eoh_stage_shared_private.valid_text(body,1800)),assets uuid[] not null default '{}' check(cardinality(assets)<=6),rights boolean not null check(rights),
 state text not null default 'draft' check(state in('draft','returned','submitted','approved','rejected','ready','published','withdrawn','archived')),version integer not null default 1 check(version>0),
 submitted jsonb,published jsonb,review_note text not null default '' check(length(review_note)<=300));
create index shared_items_owner on eoh_stage_shared_private.items(owner);
create index shared_items_channel on eoh_stage_shared_private.items(channel);
create index shared_items_category on eoh_stage_shared_private.items(category);
create table eoh_stage_shared_private.profiles(
 actor uuid primary key references eoh_stage_shared_private.roles(actor),alias text not null check(eoh_stage_shared_private.valid_text(alias,60)),language text not null check(eoh_stage_shared_private.lang(language)),avatar uuid references eoh_stage_shared_private.media(id),version integer not null default 1 check(version>0));
create index shared_profile_avatar on eoh_stage_shared_private.profiles(avatar);
create table eoh_stage_shared_private.access_requests(
 id uuid primary key default gen_random_uuid(),owner uuid not null references eoh_stage_shared_private.roles(actor),channel text not null check(eoh_stage_shared_private.mode(channel) is not null),reason text not null check(eoh_stage_shared_private.valid_text(reason,300)),state text not null default 'pending' check(state in('pending','approved','rejected')),note text not null default '' check(length(note)<=300),version integer not null default 1 check(version>0));
create unique index shared_one_pending on eoh_stage_shared_private.access_requests(owner,channel) where state='pending';
create index shared_access_owner on eoh_stage_shared_private.access_requests(owner);
create table eoh_stage_shared_private.events(id bigint generated always as identity primary key,actor uuid not null references eoh_stage_shared_private.roles(actor),subject uuid references eoh_stage_shared_private.roles(actor),target uuid not null,channel text,op text not null,version integer not null,at timestamptz not null default clock_timestamp());
create index shared_events_actor on eoh_stage_shared_private.events(actor);
create index shared_events_subject on eoh_stage_shared_private.events(subject);
create table eoh_stage_shared_private.replays(actor uuid not null references eoh_stage_shared_private.roles(actor),request uuid not null,op text not null,target uuid,expected integer,payload jsonb not null,receipt jsonb not null,primary key(actor,request));
do $$declare t text;begin
 foreach t in array array['roles','categories','media','items','profiles','access_requests','events','replays'] loop
 execute format('alter table eoh_stage_shared_private.%I enable row level security',t);
 execute format('revoke all on eoh_stage_shared_private.%I from public,anon,authenticated,service_role',t);
 execute format('create policy shared_default_deny on eoh_stage_shared_private.%I for all to public using (false) with check (false)',t);
 end loop;
end$$;
create function eoh_stage_shared_private.require(ok boolean,msg text default 'denied') returns void language plpgsql immutable set search_path='' as $$
 begin if ok is distinct from true then raise exception 'shared %',msg using errcode=case when msg='denied' then '42501' else '22023' end;end if;end$$;
create function eoh_stage_shared_private.scoped(a uuid,r text,c text) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from eoh_stage_shared_private.roles where actor=a and role=r and active and synthetic_only and c=any(scopes))
$$;
create function eoh_stage_shared_private.file_owner(a uuid,c text,p text) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from eoh_stage_shared_private.roles where actor=a and active and synthetic_only and ((p='content' and role='editor' and c=any(scopes)) or(p='avatar' and role in('member','editor','publisher'))))
$$;
create function eoh_stage_shared_private.present(m eoh_stage_shared_private.media) returns boolean language sql stable set search_path='' as $$
 select exists(select 1 from storage.objects o where o.bucket_id='eoh-stage-shared-synthetic' and o.name=(m).path and o.owner_id=(m).owner::text and o.archived_at is null and not o.is_delete_marker and o.metadata->>'size'=(m).bytes::text and o.metadata->>'mimetype'=(m).mime)
$$;
-- No read, update, delete or signing permission on this bucket is added.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('eoh-stage-shared-synthetic','eoh-stage-shared-synthetic',false,1048576,array['image/png','image/jpeg','image/webp','application/pdf','text/plain','audio/mpeg','video/mp4','text/vtt']);
create function eoh_stage_shared_private.can_upload(n text,o text) returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null or o is distinct from auth.uid()::text then return false;end if;
 perform pg_advisory_xact_lock(2026122036);
 return exists(select 1 from eoh_stage_shared_private.media m where m.path=n and m.owner=auth.uid() and m.state='reserved' and m.expires_at>clock_timestamp() and eoh_stage_shared_private.file_owner(m.owner,m.channel,m.purpose))
 and not exists(select 1 from storage.objects where bucket_id='eoh-stage-shared-synthetic' and name=n);
end$$;
create policy eoh_stage_shared_upload on storage.objects for insert to authenticated with check(bucket_id='eoh-stage-shared-synthetic' and archived_at is null and not is_delete_marker and eoh_stage_shared_private.can_upload(name,owner_id));
-- Strictly typed attachments. Metadata is confirmed, not scanned; bytes never offered to readers.
create function eoh_stage_shared_private.valid_assets(a uuid,c text,ids uuid[]) returns boolean language sql stable set search_path='' as $$
 select cardinality(ids)<=6 and cardinality(ids)=(select count(distinct x) from unnest(ids) x) and not exists(
 select 1 from unnest(ids) x where not exists(select 1 from eoh_stage_shared_private.media m where m.id=x and m.owner=a and m.channel=c and m.purpose='content' and m.state='confirmed' and eoh_stage_shared_private.present(m)))
$$;
create function eoh_stage_shared_private.asset_projection(ids uuid[]) returns jsonb language sql stable set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('title',m.title,'mime',m.mime,'size',m.bytes) order by m.id),'[]'::jsonb) from eoh_stage_shared_private.media m where m.id=any(ids)
$$;
create function eoh_stage_shared_private.snapshot() returns jsonb language plpgsql stable security definer set search_path='' as $$
declare me uuid:=auth.uid();r eoh_stage_shared_private.roles;
begin
 select * into r from eoh_stage_shared_private.roles where actor=me and active and synthetic_only;
 perform eoh_stage_shared_private.require(me is not null and r.actor is not null);
 return jsonb_build_object('actor',me,'role',r.role,'scopes',r.scopes,
 'categories',coalesce((select jsonb_agg(to_jsonb(c) order by c.id) from eoh_stage_shared_private.categories c where c.channel=any(r.scopes)),'[]'::jsonb),
 'media',coalesce((select jsonb_agg(to_jsonb(m) order by m.id) from eoh_stage_shared_private.media m where m.owner=me and eoh_stage_shared_private.file_owner(me,m.channel,m.purpose)),'[]'::jsonb),
 'items',coalesce((select jsonb_agg(case when i.owner=me and r.role='editor' then to_jsonb(i)
 else i.submitted||jsonb_build_object('id',i.id,'owner',i.owner,'channel',i.channel,'state',case when i.state='draft' then 'revision' else i.state end,'version',case when i.state in('draft','returned') then (i.submitted->>'version')::integer else i.version end,'review_note',i.review_note,'published_version',(i.published->>'version')::integer) end order by i.id)
 from eoh_stage_shared_private.items i where i.channel=any(r.scopes) and ((r.role='editor' and i.owner=me) or(r.role='publisher' and i.submitted is not null))),'[]'::jsonb),
 'profile',(select to_jsonb(p) from eoh_stage_shared_private.profiles p where p.actor=me),
 'requests',coalesce((select jsonb_agg(to_jsonb(q) order by q.id) from eoh_stage_shared_private.access_requests q where q.owner=me or r.role='identity_admin'),'[]'::jsonb),
 'roles',case when r.role='identity_admin' then coalesce((select jsonb_agg(to_jsonb(t)-'synthetic_only' order by t.actor) from eoh_stage_shared_private.roles t where t.actor<>me),'[]'::jsonb) else '[]'::jsonb end,
 'events',coalesce((select jsonb_agg(to_jsonb(e) order by e.id) from eoh_stage_shared_private.events e where e.actor=me or e.subject=me or(r.role='identity_admin' and(e.op like 'role.%' or e.op='identity.disable')) or(r.role='publisher' and e.channel=any(r.scopes) and e.op in('content.submit','content.approve','content.return','content.reject','content.publish','content.withdraw'))),'[]'::jsonb));
end$$;
create function eoh_stage_shared_private.read_public(c text,l text) returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 perform eoh_stage_shared_private.require(eoh_stage_shared_private.mode(c)='public' and eoh_stage_shared_private.lang(l),'channel');
 return coalesce((select jsonb_agg(i.published-'asset_ids' order by i.id) from eoh_stage_shared_private.items i where i.channel=c and i.published->>'language'=l and eoh_stage_shared_private.scoped(i.owner,'editor',c)),'[]'::jsonb);
end$$;
create function eoh_stage_shared_private.change(op text,target uuid,expected integer,request_id uuid,d jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare me uuid:=auth.uid();r eoh_stage_shared_private.roles;prev eoh_stage_shared_private.replays;
 c eoh_stage_shared_private.categories;m eoh_stage_shared_private.media;i eoh_stage_shared_private.items;
 p eoh_stage_shared_private.profiles;q eoh_stage_shared_private.access_requests;other eoh_stage_shared_private.roles;
 allowed text[];keys text[];ch text;sub uuid;rid uuid;ver int;st text;ids uuid[];cid uuid;avatar_id uuid;result jsonb;ext text;pur text;num int;
begin
 perform eoh_stage_shared_private.require(me is not null);
 perform pg_advisory_xact_lock(2026122036);
 select * into r from eoh_stage_shared_private.roles where actor=me and active and synthetic_only;
 perform eoh_stage_shared_private.require(r.actor is not null);
 perform eoh_stage_shared_private.require(request_id is not null and op is not null and jsonb_typeof(d)='object' and octet_length(d::text)<=10000,'payload');
 select * into prev from eoh_stage_shared_private.replays x where x.actor=me and x.request=request_id;
 if found then perform eoh_stage_shared_private.require(prev.op=op and prev.target is not distinct from target and prev.expected is not distinct from expected and prev.payload=d,'replay');return prev.receipt;end if;
 perform eoh_stage_shared_private.require((select count(*) from eoh_stage_shared_private.replays)<600,'quota');
 allowed:=case op
 when 'category.create' then array['channel','language','label'] when 'category.archive' then array[]::text[]
 when 'media.reserve' then array['channel','purpose','title','mime','bytes','sha256','rights']
 when 'media.confirm' then array['sha256'] when 'media.release' then array[]::text[] when 'media.withdraw' then array[]::text[]
 when 'content.create' then array['channel','category','language','title','body','assets','rights'] when 'content.save' then array['category','language','title','body','assets','rights']
 when 'content.return' then array['note'] when 'content.approve' then array['note'] when 'content.reject' then array['note']
 when 'content.submit' then array[]::text[] when 'content.publish' then array[]::text[] when 'content.withdraw' then array[]::text[] when 'content.archive' then array[]::text[] when 'content.revise' then array[]::text[]
 when 'profile.save' then array['alias','language','avatar'] when 'role.request' then array['channel','reason'] when 'role.decide' then array['accept','note']
 when 'role.revoke' then array['channel'] when 'identity.disable' then array[]::text[] else null end;
 select coalesce(array_agg(key),array[]::text[]) into keys from jsonb_object_keys(d) x(key);
 perform eoh_stage_shared_private.require(allowed is not null and cardinality(keys)=cardinality(allowed) and keys<@allowed,'keys');
 perform eoh_stage_shared_private.require(not exists(select 1 from jsonb_each(d) x where case when x.key in('rights','accept') then jsonb_typeof(x.value)<>'boolean' when x.key='assets' then jsonb_typeof(x.value)<>'array' when x.key='bytes' then jsonb_typeof(x.value)<>'number' when x.key in('avatar','channel') and x.value='null'::jsonb then false else jsonb_typeof(x.value)<>'string' end),'types');
 if op in('category.create','media.reserve','content.create','role.request') then perform eoh_stage_shared_private.require(target is null and expected is null,'target');
 elsif op='profile.save' then perform eoh_stage_shared_private.require(target is null and expected>=0,'target');
 elsif op in('role.revoke','identity.disable') then perform eoh_stage_shared_private.require(target is not null and expected is null,'target');
 else perform eoh_stage_shared_private.require(target is not null and expected>=1,'version');end if;
 if op='category.create' then
 ch:=d->>'channel';perform eoh_stage_shared_private.require(eoh_stage_shared_private.scoped(me,'publisher',ch));
 perform eoh_stage_shared_private.require((select count(*) from eoh_stage_shared_private.categories)<60,'quota');
 insert into eoh_stage_shared_private.categories(channel,language,label) values(ch,d->>'language',trim(d->>'label')) returning * into c;
 rid:=c.id;ver:=c.version;st:='active';
 elsif op='category.archive' then
 select * into c from eoh_stage_shared_private.categories where id=target;
 perform eoh_stage_shared_private.require(eoh_stage_shared_private.scoped(me,'publisher',c.channel));
 perform eoh_stage_shared_private.require(c.version=expected and c.active and not exists(select 1 from eoh_stage_shared_private.items x where x.state<>'archived' and (x.category=c.id or x.submitted->>'category'=c.id::text or x.published->>'category'=c.id::text)),'in use/version');
 update eoh_stage_shared_private.categories set active=false,version=version+1 where id=c.id returning * into c;
 rid:=c.id;ch:=c.channel;ver:=c.version;st:='archived';
 elsif op='media.reserve' then
 ch:=d->>'channel';pur:=d->>'purpose';
 perform eoh_stage_shared_private.require(eoh_stage_shared_private.file_owner(me,ch,pur) and (d->>'rights')::boolean);
 perform eoh_stage_shared_private.require((select count(*) from eoh_stage_shared_private.media where state<>'released')<4 and (select count(*) from eoh_stage_shared_private.media)<40,'media quota');
 num:=(d->>'bytes')::integer;ext:=case d->>'mime' when 'image/png' then 'png' when 'image/jpeg' then 'jpg' when 'image/webp' then 'webp' when 'application/pdf' then 'pdf' when 'text/plain' then 'txt' when 'audio/mpeg' then 'mp3' when 'video/mp4' then 'mp4' when 'text/vtt' then 'vtt' end;
 perform eoh_stage_shared_private.require(ext is not null,'mime');rid:=gen_random_uuid();
 insert into eoh_stage_shared_private.media(id,owner,channel,purpose,title,mime,bytes,sha256,path) values(rid,me,ch,pur,trim(d->>'title'),d->>'mime',num,d->>'sha256',me::text||'/'||rid::text||'.'||ext) returning * into m;
 sub:=me;ver:=m.version;st:=m.state;
 elsif op like 'media.%' then
 select * into m from eoh_stage_shared_private.media where id=target;
 perform eoh_stage_shared_private.require(m.owner=me and eoh_stage_shared_private.file_owner(me,m.channel,m.purpose));
 perform eoh_stage_shared_private.require(m.version=expected,'version');
 if op='media.confirm' then
 perform eoh_stage_shared_private.require(m.state='reserved' and m.expires_at>clock_timestamp() and m.sha256=d->>'sha256' and eoh_stage_shared_private.present(m),'not confirmed');st:='confirmed';
 elsif op='media.release' then
 perform eoh_stage_shared_private.require(m.state='reserved' and m.expires_at<=clock_timestamp() and not exists(select 1 from storage.objects where bucket_id='eoh-stage-shared-synthetic' and name=m.path),'not releasable');st:='released';
 else
 perform eoh_stage_shared_private.require(m.state='confirmed' and not exists(select 1 from eoh_stage_shared_private.items x where x.state<>'archived' and (m.id=any(x.assets) or coalesce(x.submitted->'asset_ids','[]') ? m.id::text or coalesce(x.published->'asset_ids','[]') ? m.id::text)) and not exists(select 1 from eoh_stage_shared_private.profiles x where x.avatar=m.id),'in use');st:='withdrawn';
 end if;
 update eoh_stage_shared_private.media set state=st,version=version+1 where id=m.id returning * into m;rid:=m.id;ch:=m.channel;sub:=me;ver:=m.version;
 elsif op like 'content.%' then
 if op='content.create' then
 ch:=d->>'channel';perform eoh_stage_shared_private.require(eoh_stage_shared_private.scoped(me,'editor',ch));
 perform eoh_stage_shared_private.require((select count(*) from eoh_stage_shared_private.items)<60,'quota');
 else
 select * into i from eoh_stage_shared_private.items where id=target;ch:=i.channel;
 perform eoh_stage_shared_private.require(i.id is not null);
 if op in('content.approve','content.return','content.reject','content.publish','content.withdraw') then
 perform eoh_stage_shared_private.require(i.owner<>me and i.submitted is not null and eoh_stage_shared_private.scoped(me,'publisher',ch));
 else perform eoh_stage_shared_private.require(i.owner=me and eoh_stage_shared_private.scoped(me,'editor',ch));end if;
 perform eoh_stage_shared_private.require(expected=case when op='content.withdraw' and i.published is not null then (i.published->>'version')::integer else i.version end,'version');
 end if;
 if op in('content.create','content.save') then
 cid:=(d->>'category')::uuid;select coalesce(array_agg(x::uuid),array[]::uuid[]) into ids from jsonb_array_elements_text(d->'assets') x;
 perform eoh_stage_shared_private.require((d->>'rights')::boolean and exists(select 1 from eoh_stage_shared_private.categories z where z.id=cid and z.active and z.channel=ch and z.language=d->>'language') and eoh_stage_shared_private.valid_assets(me,ch,ids),'category/assets/rights');
 if op='content.create' then
 insert into eoh_stage_shared_private.items(owner,channel,category,language,title,body,assets,rights) values(me,ch,cid,d->>'language',d->>'title',d->>'body',ids,true) returning * into i;
 else perform eoh_stage_shared_private.require(i.state in('draft','returned'),'state');
 update eoh_stage_shared_private.items set category=cid,language=d->>'language',title=d->>'title',body=d->>'body',assets=ids,version=version+1 where id=i.id returning * into i;end if;
 elsif op='content.submit' then
 perform eoh_stage_shared_private.require(i.state in('draft','returned') and exists(select 1 from eoh_stage_shared_private.categories z where z.id=i.category and z.active) and eoh_stage_shared_private.valid_assets(me,ch,i.assets),'state/assets');
 update eoh_stage_shared_private.items set state='submitted',review_note='',version=version+1,submitted=jsonb_build_object('category',i.category,'language',i.language,'title',i.title,'body',i.body,'asset_ids',to_jsonb(i.assets),'assets',eoh_stage_shared_private.asset_projection(i.assets),'version',i.version+1) where id=i.id returning * into i;
 elsif op in('content.approve','content.reject','content.return') then
 perform eoh_stage_shared_private.require(i.state='submitted' and eoh_stage_shared_private.scoped(i.owner,'editor',ch) and eoh_stage_shared_private.valid_text(d->>'note',300),'state/note');
 st:=case op when 'content.approve' then 'approved' when 'content.return' then 'returned' else 'rejected' end;
 update eoh_stage_shared_private.items set state=st,review_note=d->>'note',version=version+1 where id=i.id returning * into i;
 elsif op='content.publish' then
 perform eoh_stage_shared_private.require(i.state='approved' and eoh_stage_shared_private.scoped(i.owner,'editor',ch) and eoh_stage_shared_private.valid_assets(i.owner,ch,i.assets) and exists(select 1 from eoh_stage_shared_private.categories z where z.id=i.category and z.active),'state/assets');
 st:=case when eoh_stage_shared_private.mode(ch)='public' then 'published' else 'ready' end;
 update eoh_stage_shared_private.items set state=st,version=version+1,published=case when st='published' then i.submitted||jsonb_build_object('id',i.id,'channel',i.channel,'version',i.version+1) else null end where id=i.id returning * into i;
 elsif op='content.withdraw' then
 perform eoh_stage_shared_private.require(i.published is not null or i.state in('approved','ready'),'state');
 update eoh_stage_shared_private.items set state='withdrawn',published=null,version=version+1 where id=i.id returning * into i;
 elsif op='content.revise' then
 perform eoh_stage_shared_private.require(i.state in('published','ready','rejected','withdrawn'),'state');
 update eoh_stage_shared_private.items set state='draft',review_note='',version=version+1 where id=i.id returning * into i;
 elsif op='content.archive' then
 perform eoh_stage_shared_private.require(i.published is null and i.state in('draft','returned','rejected','withdrawn','ready'),'state');
 update eoh_stage_shared_private.items set state='archived',version=version+1 where id=i.id returning * into i;
 end if;
 rid:=i.id;sub:=i.owner;ver:=i.version;st:=i.state;
 elsif op='profile.save' then
 perform eoh_stage_shared_private.require(r.role in('member','editor','publisher'));
 select * into p from eoh_stage_shared_private.profiles where actor=me;
 perform eoh_stage_shared_private.require(coalesce(p.version,0)=expected,'version');avatar_id:=(d->>'avatar')::uuid;
 perform eoh_stage_shared_private.require(avatar_id is null or exists(select 1 from eoh_stage_shared_private.media z where z.id=avatar_id and z.owner=me and z.purpose='avatar' and z.state='confirmed' and eoh_stage_shared_private.present(z)),'avatar');
 insert into eoh_stage_shared_private.profiles(actor,alias,language,avatar) values(me,d->>'alias',d->>'language',avatar_id) on conflict(actor) do update set alias=excluded.alias,language=excluded.language,avatar=excluded.avatar,version=eoh_stage_shared_private.profiles.version+1 returning * into p;
 rid:=me;sub:=me;ver:=p.version;st:='active';
 elsif op='role.request' then
 ch:=d->>'channel';perform eoh_stage_shared_private.require(r.role in('member','editor') and eoh_stage_shared_private.mode(ch) is not null and not(ch=any(r.scopes)));
 perform eoh_stage_shared_private.require((select count(*) from eoh_stage_shared_private.access_requests)<30,'quota');
 insert into eoh_stage_shared_private.access_requests(owner,channel,reason) values(me,ch,d->>'reason') returning * into q;
 rid:=q.id;sub:=me;ver:=q.version;st:=q.state;
 elsif op='role.decide' then
 select * into q from eoh_stage_shared_private.access_requests where id=target;
 select * into other from eoh_stage_shared_private.roles where actor=q.owner and active and synthetic_only;
 perform eoh_stage_shared_private.require(r.role='identity_admin' and me<>q.owner and other.role in('member','editor'));
 perform eoh_stage_shared_private.require(q.state='pending' and q.version=expected and eoh_stage_shared_private.valid_text(d->>'note',300),'state/version/note');
 st:=case when (d->>'accept')::boolean then 'approved' else 'rejected' end;
 if st='approved' then update eoh_stage_shared_private.roles set role='editor',scopes=case when q.channel=any(scopes) then scopes else array_append(scopes,q.channel) end where actor=q.owner;end if;
 update eoh_stage_shared_private.access_requests set state=st,note=d->>'note',version=version+1 where id=q.id returning * into q;
 rid:=q.id;sub:=q.owner;ch:=q.channel;ver:=q.version;
 elsif op in('role.revoke','identity.disable') then
 select * into other from eoh_stage_shared_private.roles where actor=target and active and synthetic_only;
 perform eoh_stage_shared_private.require(r.role='identity_admin' and other.actor<>me and other.actor is not null);
 if op='role.revoke' then
 ch:=d->>'channel';perform eoh_stage_shared_private.require(other.role='editor' and ch=any(other.scopes));
 update eoh_stage_shared_private.roles set scopes=array_remove(scopes,ch) where actor=target;
 else update eoh_stage_shared_private.roles set active=false where actor=target;end if;
 update eoh_stage_shared_private.items set state='withdrawn',published=null,version=version+1 where owner=target and state<>'archived' and (op='identity.disable' or channel=ch);
 rid:=target;sub:=target;ver:=1;st:='revoked';
 end if;
 perform eoh_stage_shared_private.require(rid is not null and ver is not null,'result');
 insert into eoh_stage_shared_private.events(actor,subject,target,channel,op,version) values(me,sub,rid,ch,op,ver);
 result:=jsonb_build_object('id',rid,'version',ver,'state',st);
 if op='media.reserve' then result:=result||jsonb_build_object('path',m.path);end if;
 insert into eoh_stage_shared_private.replays(actor,request,op,target,expected,payload,receipt) values(me,request_id,op,target,expected,d,result);
 return result;
end$$;
-- Only public invoker wrappers are exposed; no tables or privileged public functions.
create function public.eoh_stage_shared_snapshot() returns jsonb language sql stable security invoker set search_path='' as $$ select eoh_stage_shared_private.snapshot() $$;
create function public.eoh_stage_shared_change(p_op text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$ select eoh_stage_shared_private.change(p_op,p_id,p_expected,p_request,p_data) $$;
create function public.eoh_stage_shared_read(p_channel text,p_language text) returns jsonb language sql stable security invoker set search_path='' as $$ select eoh_stage_shared_private.read_public(p_channel,p_language) $$;
revoke all on all functions in schema eoh_stage_shared_private from public,anon,authenticated,service_role;
revoke all on function public.eoh_stage_shared_snapshot(),public.eoh_stage_shared_change(text,uuid,integer,uuid,jsonb),public.eoh_stage_shared_read(text,text) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_shared_private.snapshot(),eoh_stage_shared_private.change(text,uuid,integer,uuid,jsonb),eoh_stage_shared_private.can_upload(text,text),public.eoh_stage_shared_snapshot(),public.eoh_stage_shared_change(text,uuid,integer,uuid,jsonb) to authenticated;
grant execute on function eoh_stage_shared_private.read_public(text,text),public.eoh_stage_shared_read(text,text) to anon,authenticated;
commit;
