-- Rollback-only test of proposed patch; run only against original guarded staging definitions.
begin;
DO $guard$ BEGIN
 PERFORM pg_advisory_xact_lock(2026122036);
 IF md5(pg_get_functiondef('eoh_stage_shared_private.change(text,uuid,integer,uuid,jsonb)'::regprocedure)) <> '1016c16c8d37a1c2bd04570808436361' OR md5(pg_get_functiondef('eoh_stage_shared_private.read_public(text,text)'::regprocedure)) <> 'cacfef06cbef6e264fe2057679388805' THEN RAISE EXCEPTION 'Unexpected staging function versions'; END IF;
 IF EXISTS(SELECT 1 FROM eoh_stage_shared_private.items WHERE channel IN ('P31','P35') AND published IS NOT NULL) THEN RAISE EXCEPTION 'Existing generic civic publication requires review'; END IF;
END $guard$;
CREATE OR REPLACE FUNCTION eoh_stage_shared_private.change(op text, target uuid, expected integer, request_id uuid, d jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
 -- P23/P24/P25/P31/P35 must remain approved; dedicated editorial/civic RPCs are the sole readers.
 perform eoh_stage_shared_private.require(ch not in ('P23','P24','P25','P31','P35'),'specialized publication required');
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
 perform eoh_stage_shared_private.require(not exists(select 1 from eoh_stage_shared_private.access_requests z where z.owner=me and z.channel=ch and z.state='pending'),'pending request exists');
 perform eoh_stage_shared_private.require((select count(*) from eoh_stage_shared_private.access_requests)<30,'quota');
 insert into eoh_stage_shared_private.access_requests(owner,channel,reason) values(me,ch,d->>'reason') returning * into q;
 rid:=q.id;sub:=me;ver:=q.version;st:=q.state;
 elsif op='role.decide' then
 select * into q from eoh_stage_shared_private.access_requests where id=target;
 select * into other from eoh_stage_shared_private.roles where actor=q.owner and active and synthetic_only;
 perform eoh_stage_shared_private.require(r.role='identity_admin' and me<>q.owner and other.role in('member','editor'));
 perform eoh_stage_shared_private.require(q.state='pending' and q.version=expected and eoh_stage_shared_private.valid_text(d->>'note',300),'state/version/note');
 st:=case when (d->>'accept')::boolean then 'approved' else 'rejected' end;
 if st='approved' then
  -- This code shares the existing transaction lock with scope.set. Only initial enrollment; no append or parallel grants.
  perform eoh_stage_shared_private.require(cardinality(other.scopes)=0 and not exists(select 1 from eoh_stage_delegation_private.admins z where z.actor=other.actor),'initial section only; use Super Admin for reassignment');
  update eoh_stage_shared_private.roles set role='editor',scopes=array[q.channel] where actor=q.owner;
 end if;
 update eoh_stage_shared_private.access_requests set state=st,note=d->>'note',version=version+1 where id=q.id returning * into q;
 rid:=q.id;sub:=q.owner;ch:=q.channel;ver:=q.version;
 elsif op in('role.revoke','identity.disable') then
 select * into other from eoh_stage_shared_private.roles where actor=target and active and synthetic_only;
 perform eoh_stage_shared_private.require(r.role='identity_admin' and other.actor<>me and other.actor is not null and other.role in ('member','editor','publisher') and not exists(select 1 from eoh_stage_delegation_private.admins z where z.actor=other.actor));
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
end$function$;

CREATE OR REPLACE FUNCTION eoh_stage_shared_private.read_public(c text, l text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform eoh_stage_shared_private.require(eoh_stage_shared_private.mode(c)='public' and c not in ('P23','P24','P25','P31','P35') and eoh_stage_shared_private.lang(l),'channel');
 return coalesce((select jsonb_agg(i.published-'asset_ids' order by i.id) from eoh_stage_shared_private.items i where i.channel=c and i.published->>'language'=l and eoh_stage_shared_private.scoped(i.owner,'editor',c)),'[]'::jsonb);
end$function$;

-- Rollback-only: isolated staging test, no actual Auth accounts or external actions.
do $$
declare ed uuid:='be310000-0000-4000-8000-000000000001'; pub uuid:='be310000-0000-4000-8000-000000000002'; outsider uuid:='be310000-0000-4000-8000-000000000003'; ch text; g text; k text; cat uuid; item uuid; target uuid; r jsonb; rr jsonb; d jsonb; payload jsonb; req uuid; meta jsonb; future text:=to_char((now()+interval '1 day') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'); bypass text[]:='{}';
begin
 if exists(select 1 from eoh_stage_shared_private.roles where actor in(ed,pub,outsider)) or exists(select 1 from eoh_stage_civic_private.assignments where actor in(ed,pub,outsider)) then raise exception 'fixture collision'; end if;
 insert into eoh_stage_shared_private.roles(actor,role,scopes) values(ed,'editor',array['P31','P35']),(pub,'publisher',array['P31','P35']);
 insert into eoh_stage_civic_private.assignments(actor,channel,scope,role) values(ed,'P32','board','member'),(pub,'P32','board','reviewer'),(ed,'P33','board','member'),(pub,'P33','board','reviewer'),(ed,'P34','general','sender'),(pub,'P34','general','agent'),(outsider,'P32','cluster-qa-other','member');
 execute 'set local role anon';
 begin perform public.eoh_stage_civic_snapshot();raise exception 'anon snapshot unexpectedly allowed';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_civic_change('record.submit',gen_random_uuid(),'{}');raise exception 'anon mutation unexpectedly allowed';exception when insufficient_privilege then null;end;
 execute 'reset role'; execute 'set local role authenticated';
 foreach ch in array array['P32','P33','P34'] loop
  g:=case when ch='P34' then 'general' else 'board' end;
  k:=case ch when 'P32' then 'decision-draft' when 'P33' then 'recording-plan' else 'message' end;
  meta:=case when ch='P33' then jsonb_build_object('attachments','[]'::jsonb,'consent',true,'expires_at',future) else '{"attachments":[]}'::jsonb end;
  d:=jsonb_build_object('channel',ch,'scope',g,'kind',k,'language','tr','title','SYNTHETIC QA '||ch,'body','No binding decision, recording or external message. TEST only.','metadata',meta);
  perform set_config('request.jwt.claim.sub',ed::text,true);
  if ch='P33' then begin perform public.eoh_stage_civic_change('record.submit',gen_random_uuid(),jsonb_set(d,'{metadata,consent}','false'));raise exception 'missing consent unexpectedly accepted';exception when insufficient_privilege then null;end;end if;
  req:=gen_random_uuid(); r:=public.eoh_stage_civic_change('record.submit',req,d);target:=(r->>'target')::uuid;
  if r->>'state'<>'submitted' or r->>'delivery_enabled'<>'false' or r is distinct from public.eoh_stage_civic_change('record.submit',req,d) then raise exception 'submit/replay';end if;
  begin perform public.eoh_stage_civic_change('record.submit',req,d||'{"title":"CHANGED"}');raise exception 'modified replay unexpectedly accepted';exception when insufficient_privilege then null;end;
  payload:=jsonb_build_object('channel',ch,'scope',g,'id',target,'expected',1,'action',case when ch='P34' then 'received' else 'approved' end,'note','TEST checked');
  begin perform public.eoh_stage_civic_change('record.review',gen_random_uuid(),payload);raise exception 'self review unexpectedly accepted';exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  if exists(select 1 from jsonb_array_elements(public.eoh_stage_civic_snapshot()->'records') x where x->>'id'=target::text) then raise exception 'cross scope read';end if;
  begin perform public.eoh_stage_civic_change('record.review',gen_random_uuid(),payload);raise exception 'cross scope review unexpectedly accepted';exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',pub::text,true);
  rr:=public.eoh_stage_civic_change('record.review',gen_random_uuid(),payload);
  if (rr->>'state')<>(payload->>'action') or rr->>'version'<>'2' or rr->>'delivery_enabled'<>'false' then raise exception 'review';end if;
  begin perform public.eoh_stage_civic_change('record.review',gen_random_uuid(),payload);raise exception 'stale version unexpectedly accepted';exception when insufficient_privilege then null;end;
  rr:=public.eoh_stage_civic_change('record.review',gen_random_uuid(),payload||jsonb_build_object('expected',2,'action',case when ch='P34' then 'closed' else 'withdrawn' end));
  if rr->>'version'<>'3' or rr->>'state'<>(case when ch='P34' then 'closed' else 'withdrawn' end) then raise exception 'close';end if;
 end loop;
 foreach ch in array array['P31','P35'] loop
  perform set_config('request.jwt.claim.sub',pub::text,true);
  r:=public.eoh_stage_shared_change('category.create',null,null,gen_random_uuid(),jsonb_build_object('channel',ch,'language','tr','label','SYNTHETIC civic QA '||ch));cat:=(r->>'id')::uuid;
  perform set_config('request.jwt.claim.sub',ed::text,true);
  r:=public.eoh_stage_shared_change('content.create',null,null,gen_random_uuid(),jsonb_build_object('channel',ch,'category',cat,'language','tr','title','SYNTHETIC civic QA '||ch,'body','TEST only','assets','[]'::jsonb,'rights',true));item:=(r->>'id')::uuid;
  perform public.eoh_stage_shared_change('content.submit',item,1,gen_random_uuid(),'{}');
  perform set_config('request.jwt.claim.sub',pub::text,true);
  perform public.eoh_stage_shared_change('content.approve',item,2,gen_random_uuid(),'{"note":"TEST"}');
  k:=case when ch='P31' then 'sponsor' else 'notice' end;
  meta:=case when ch='P31' then '{"consent":true,"proof":"TEST private proof"}'::jsonb else '{"consent":true,"proof":"TEST private proof","link":null}'::jsonb end;
  d:=jsonb_build_object('channel',ch,'item',item,'item_version',3,'expected',0,'kind',k,'metadata',meta);
  begin perform public.eoh_stage_civic_change('publication.save',gen_random_uuid(),jsonb_set(d,'{metadata,consent}','false'));raise exception 'missing consent unexpectedly accepted';exception when insufficient_privilege then null;end;
  if exists(select 1 from jsonb_array_elements(public.eoh_stage_civic_read(ch,'tr')) x where x->>'id'=item::text) then raise exception 'unapproved visible';end if;
  begin perform public.eoh_stage_shared_change('content.publish',item,3,gen_random_uuid(),'{}');raise exception 'generic pre-consent publish unexpectedly allowed';exception when insufficient_privilege or sqlstate '22023' then null;end;
  begin perform public.eoh_stage_shared_read(ch,'tr');raise exception 'generic reader unexpectedly allowed';exception when insufficient_privilege or sqlstate '22023' then null;end;
  r:=public.eoh_stage_civic_change('publication.save',gen_random_uuid(),d);
  if r->>'state'<>'approved' or r->>'delivery_enabled'<>'false' then raise exception 'civic publication';end if;
  if not exists(select 1 from jsonb_array_elements(public.eoh_stage_civic_read(ch,'tr')) x where x->>'id'=item::text and not(x ? 'metadata') and x->>'delivery_enabled'='false') then raise exception 'civic projection';end if;
  if exists(select 1 from jsonb_array_elements(public.eoh_stage_civic_read(ch,'en')) x where x->>'id'=item::text) then raise exception 'wrong language';end if;
  perform public.eoh_stage_civic_change('publication.withdraw',gen_random_uuid(),jsonb_build_object('channel',ch,'item',item,'expected',1));
  if exists(select 1 from jsonb_array_elements(public.eoh_stage_civic_read(ch,'tr')) x where x->>'id'=item::text) then raise exception 'withdrawal failed';end if;
  -- Observe whether an ordinary shared CMS publish bypasses the dedicated civic consent gate.
  begin
   r:=public.eoh_stage_shared_change('content.publish',item,3,gen_random_uuid(),'{}');
   if r->>'state'='published' and exists(select 1 from jsonb_array_elements(public.eoh_stage_shared_read(ch,'tr')) x where x->>'id'=item::text) then bypass:=array_append(bypass,ch);end if;
  exception when insufficient_privilege or sqlstate '22023' then null;end;
 end loop;
 if cardinality(bypass)<>0 then raise exception 'generic bypass still open'; end if;
 execute 'reset role'; execute 'set local role anon';
 foreach ch in array array['P31','P35'] loop
  begin perform public.eoh_stage_shared_read(ch,'tr');raise exception 'anonymous generic civic reader unexpectedly allowed';exception when insufficient_privilege or sqlstate '22023' then null;end;
 end loop;
 execute 'reset role';
 perform set_config('eoh.qa_civic_result',jsonb_build_object('record_workflows','P32-P34 pass','specialized_publication','P31 P35 pass','generic_bypass',bypass,'rollback_only',true)::text,true);
end$$;
select current_setting('eoh.qa_civic_result') as result;
rollback;