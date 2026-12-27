-- Rollback-only regression against permanently deployed staging migration. No DDL or persistent fixture data.
begin;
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