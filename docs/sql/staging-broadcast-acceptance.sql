-- All fixtures and simulated metadata are transaction-local, never real Auth accounts or stored media.
begin;
do $$
declare ed uuid:='bd160000-0000-4000-8000-000000000001';pub uuid:='bd160000-0000-4000-8000-000000000002';other uuid:='bd160000-0000-4000-8000-000000000003';outsider uuid:='bd160000-0000-4000-8000-000000000004';ch text;cat uuid;itm uuid;news uuid;tv uuid;radio uuid;res jsonb;d jsonb;req uuid:=gen_random_uuid();t timestamptz;f uuid;p text;h text:=repeat('a',64);v int;testday date:=(now() at time zone 'UTC')::date+1;
begin
 if exists(select 1 from eoh_stage_shared_private.roles) or exists(select 1 from eoh_stage_broadcast_private.entries) or exists(select 1 from eoh_stage_broadcast_private.plans) or exists(select 1 from storage.objects where bucket_id='eoh-stage-shared-synthetic') then raise exception 'empty isolated staging required';end if;
 insert into eoh_stage_shared_private.roles(actor,role,scopes) values(ed,'editor',array['P16','P17','P19']),(pub,'publisher',array['P16','P17','P19']),(other,'publisher',array['P16']);
 execute 'set local role anon';
 if public.eoh_stage_broadcast_media('en')<>'[]'::jsonb then raise exception 'not empty';end if;
 begin perform public.eoh_stage_broadcast_snapshot();raise exception 'anon snapshot';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_broadcast_change('plan.save',gen_random_uuid(),'{}');raise exception 'anon write';exception when insufficient_privilege then null;end;
 execute 'reset role';execute 'set local role authenticated';perform set_config('request.jwt.claim.sub',outsider::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated','user_metadata',jsonb_build_object('role','publisher'))::text,true);
 begin perform public.eoh_stage_broadcast_snapshot();raise exception 'unauthorized snapshot';exception when insufficient_privilege then null;end;
 begin perform count(*) from eoh_stage_broadcast_private.entries;raise exception 'direct read';exception when insufficient_privilege then null;end;
 begin insert into eoh_stage_broadcast_private.plans(channel) values('P17');raise exception 'direct write';exception when insufficient_privilege then null;end;
 foreach ch in array array['P16','P17','P19'] loop
  perform set_config('request.jwt.claim.sub',pub::text,true);
  res:=public.eoh_stage_shared_change('category.create',null,null,gen_random_uuid(),jsonb_build_object('channel',ch,'language','en','label','TEST'));
  cat:=(res->>'id')::uuid;perform set_config('request.jwt.claim.sub',ed::text,true);
  -- Simulate confirmed file metadata inside this rolled-back transaction only. No binary is uploaded or probed.
  if ch<>'P16' then
   res:=public.eoh_stage_shared_change('media.reserve',null,null,gen_random_uuid(),jsonb_build_object('channel',ch,'purpose','content','title','TEST asset','mime',case when ch='P17' then 'video/mp4' else 'audio/mpeg' end,'bytes',8,'sha256',h,'rights',true));f:=(res->>'id')::uuid;p:=res->>'path';
   execute 'reset role';
   insert into storage.objects(bucket_id,name,owner_id,metadata) values('eoh-stage-shared-synthetic',p,ed::text,jsonb_build_object('size',8,'mimetype',case when ch='P17' then 'video/mp4' else 'audio/mpeg' end));
   execute 'set local role authenticated';perform set_config('request.jwt.claim.sub',ed::text,true);
   perform public.eoh_stage_shared_change('media.confirm',f,1,gen_random_uuid(),jsonb_build_object('sha256',h));
  end if;
  res:=public.eoh_stage_shared_change('content.create',null,null,gen_random_uuid(),jsonb_build_object('channel',ch,'category',cat,'language','en','title','TEST '||ch,'body','TEST synthetic content','assets',case when ch='P16' then '[]'::jsonb else jsonb_build_array(f) end,'rights',true));itm:=(res->>'id')::uuid;
  perform public.eoh_stage_shared_change('content.submit',itm,1,gen_random_uuid(),'{}');perform set_config('request.jwt.claim.sub',pub::text,true);
  perform public.eoh_stage_shared_change('content.approve',itm,2,gen_random_uuid(),' {"note":"TEST approval"}');perform public.eoh_stage_shared_change('content.publish',itm,3,gen_random_uuid(),'{}');
  d:=jsonb_build_object('channel',ch,'id',itm,'item_version',4,'expected',0,'kind',case ch when 'P16' then 'press' when 'P17' then 'video' else 'poetry' end,'source_note','TEST source evidence','rights_basis','owned-by-echoes','territory','worldwide','attribution','TEST credit','uses',case when ch='P16' then '["editorial"]'::jsonb else '["scheduled-broadcast","on-demand"]'::jsonb end,'until_date',testday+30,'rating','general','duration_seconds',case when ch='P16' then 0 else 60 end,'sponsor_approved',false);
  perform set_config('request.jwt.claim.sub',ed::text,true);begin perform public.eoh_stage_broadcast_change('entry.save',gen_random_uuid(),d);raise exception 'editor self review';exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',pub::text,true);res:=public.eoh_stage_broadcast_change('entry.save',gen_random_uuid(),d);
  if ch='P16' then news:=itm;elsif ch='P17' then tv:=itm;else radio:=itm;end if;
 end loop;
 if jsonb_array_length(public.eoh_stage_broadcast_media('en'))<>1 or public.eoh_stage_broadcast_media('tr')<>'[]'::jsonb then raise exception 'public language gate';end if;
 if public.eoh_stage_broadcast_media('en')::text ~ 'source_note|rights_basis|reviewed_by|asset_ids|owner|file_metadata' then raise exception 'public redaction';end if;
 if jsonb_array_length(public.eoh_stage_broadcast_snapshot()->'entries')<>3 then raise exception 'scoped entries';end if;
 t:=(testday+time '09:00') at time zone 'Europe/Istanbul';
 d:=jsonb_build_object('channel','P19','expected',0,'slots',jsonb_build_array(jsonb_build_object('entry',radio,'start',to_char(t at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'))),'rotation','[]'::jsonb);
 res:=public.eoh_stage_broadcast_change('plan.save',req,d);if res is distinct from public.eoh_stage_broadcast_change('plan.save',req,d) then raise exception 'replay';end if;
 begin perform public.eoh_stage_broadcast_change('plan.save',req,d||'{"expected":1}');raise exception 'changed replay';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_broadcast_change('plan.save',gen_random_uuid(),d);raise exception 'stale plan';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_broadcast_change('plan.save',gen_random_uuid(),jsonb_build_object('channel','P19','expected',1,'slots',jsonb_build_array(jsonb_build_object('entry',radio,'start',to_char((t+interval '2 hours') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'))),'rotation','[]'::jsonb));raise exception 'outside poetry window';exception when insufficient_privilege then null;end;
 d:=jsonb_build_object('channel','P17','expected',0,'slots',jsonb_build_array(jsonb_build_object('entry',tv,'start',to_char(t at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"'))),'rotation',jsonb_build_array(tv));
 begin perform public.eoh_stage_broadcast_change('plan.save',gen_random_uuid(),jsonb_set(d,'{slots}',(d->'slots')||(d->'slots')));raise exception 'overlap';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',other::text,true);begin perform public.eoh_stage_broadcast_change('plan.save',gen_random_uuid(),d);raise exception 'cross channel';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',pub::text,true);perform public.eoh_stage_broadcast_change('plan.save',gen_random_uuid(),d);
 begin perform public.eoh_stage_broadcast_change('live.start',gen_random_uuid(),'{"channel":"P17"}');raise exception 'live opened';exception when insufficient_privilege then null;end;
 perform public.eoh_stage_shared_change('content.withdraw',tv,4,gen_random_uuid(),'{}');
 if exists(select 1 from jsonb_array_elements(public.eoh_stage_broadcast_snapshot()->'plans')x where x->>'channel'='P17' and (x->'slots'<>'[]'::jsonb or x->'rotation'<>'[]'::jsonb)) then raise exception 'withdrawn content planned';end if;
 perform public.eoh_stage_shared_change('content.withdraw',news,4,gen_random_uuid(),'{}');if public.eoh_stage_broadcast_media('en')<>'[]'::jsonb then raise exception 'withdrawn news visible';end if;
 execute 'reset role';if (select count(*) from eoh_stage_broadcast_private.events)<>5 then raise exception 'audit count';end if;
end$$;
select 'P16_P20_BROADCAST_ROLLBACK_ACCEPTANCE_OK' as result;
rollback;
