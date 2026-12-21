-- Run ONLY against the empty, authorized isolated staging project, then roll back.
begin;
do $$
declare ed uuid:='be210000-0000-4000-8000-000000000001';pub uuid:='be210000-0000-4000-8000-000000000002';outsider uuid:='be210000-0000-4000-8000-000000000003';limited uuid:='be210000-0000-4000-8000-000000000004';ch text;cat uuid;item uuid;r jsonb;b jsonb;d jsonb;sid uuid;social uuid;story uuid;literature uuid;nomination uuid;slot uuid;req uuid:=gen_random_uuid();p text:=to_char(now() at time zone 'UTC','YYYY-MM');y text:=left(p,4);t text:=to_char((now()+interval '1 day') at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS"Z"');
begin
 if exists(select 1 from eoh_stage_shared_private.roles) or exists(select 1 from eoh_stage_editorial_private.entries) or exists(select 1 from eoh_stage_editorial_private.events) then raise exception 'empty isolated staging required';end if;
 insert into eoh_stage_shared_private.roles(actor,role,scopes) values(ed,'editor',array['P21','P23','P24','P25']),(pub,'publisher',array['P21','P23','P24','P25']),(limited,'publisher',array['P21']);
 execute 'set local role anon';
 if public.eoh_stage_editorial_read('P25','en')<>'[]'::jsonb then raise exception 'nonempty';end if;
 begin perform public.eoh_stage_editorial_snapshot();raise exception 'anon snapshot';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_editorial_change('entry.save',gen_random_uuid(),'{}');raise exception 'anon write';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_editorial_handoff(gen_random_uuid(),1);raise exception 'anon handoff';exception when insufficient_privilege then null;end;
 execute 'reset role';execute 'set local role authenticated';perform set_config('request.jwt.claim.sub',outsider::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',outsider,'role','authenticated','user_metadata',jsonb_build_object('role','publisher'))::text,true);
 begin perform public.eoh_stage_editorial_snapshot();raise exception 'fake role';exception when insufficient_privilege then null;end;
 begin perform count(*) from eoh_stage_editorial_private.entries;raise exception 'direct read';exception when insufficient_privilege then null;end;
 b:='{"rights_basis":"owned-by-echoes","credit":"TEST credit","consent":"anonymous-no-identifiers","evidence":"TEST private proof"}';
 foreach ch in array array['P21','P23','P24','P25'] loop
  perform set_config('request.jwt.claim.sub',pub::text,true);r:=public.eoh_stage_shared_change('category.create',null,null,gen_random_uuid(),jsonb_build_object('channel',ch,'language','en','label','TEST'));cat:=(r->>'id')::uuid;
  perform set_config('request.jwt.claim.sub',ed::text,true);r:=public.eoh_stage_shared_change('content.create',null,null,gen_random_uuid(),jsonb_build_object('channel',ch,'category',cat,'language','en','title','TEST '||ch,'body','TEST private or free text','assets','[]'::jsonb,'rights',true));item:=(r->>'id')::uuid;
  perform public.eoh_stage_shared_change('content.submit',item,1,gen_random_uuid(),'{}');perform set_config('request.jwt.claim.sub',pub::text,true);perform public.eoh_stage_shared_change('content.approve',item,2,gen_random_uuid(),'{"note":"TEST"}');
  if ch='P21' then perform public.eoh_stage_shared_change('content.publish',item,3,gen_random_uuid(),'{}');end if;
  d:=jsonb_build_object('channel',ch,'item',item,'item_version',case when ch='P21' then 4 else 3 end,'variant',case when ch='P21' then 'x' else 'portal' end,'expected',0,'metadata',b||case ch when 'P21' then '{"title":"TEST title","caption":"TEST caption","tags":["#Echoes"],"cover":null,"subtitle":null}'::jsonb when 'P23' then '{"kind":"text","author":"TEST author"}'::jsonb when 'P24' then '{"kind":"book","author":"TEST author","format":"text","access":"paid","cover":null}'::jsonb else '{"nominee":"TEST nominee","reason":"TEST reason"}'::jsonb end);
  perform set_config('request.jwt.claim.sub',ed::text,true);begin perform public.eoh_stage_editorial_change('entry.save',gen_random_uuid(),d);raise exception 'self review';exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',pub::text,true);
  if ch='P21' then
   begin perform public.eoh_stage_editorial_change('entry.save',gen_random_uuid(),d||'{"variant":"tiktok"}');raise exception 'video missing';exception when insufficient_privilege then null;end;
  end if;
  if ch='P24' then
   begin perform public.eoh_stage_editorial_change('entry.save',gen_random_uuid(),jsonb_set(d,'{metadata,format}','"epub-pending"'));raise exception 'EPUB enabled';exception when insufficient_privilege then null;end;
  end if;
  r:=public.eoh_stage_editorial_change('entry.save',gen_random_uuid(),d);sid:=(r->>'target')::uuid;
  begin perform public.eoh_stage_editorial_change('entry.save',gen_random_uuid(),d);raise exception 'stale save';exception when insufficient_privilege then null;end;
  if ch='P21' then social:=sid;elsif ch='P23' then story:=sid;elsif ch='P24' then literature:=sid;else nomination:=sid;end if;
  if ch<>'P21' and public.eoh_stage_shared_read(ch,'en')<>'[]'::jsonb then raise exception 'generic public projection leak';end if;
 end loop;
 if public.eoh_stage_editorial_read('P25','en')<>'[]'::jsonb or public.eoh_stage_editorial_read('P21','en')<>'[]'::jsonb then raise exception 'private candidate or social visible';end if;
 if jsonb_array_length(public.eoh_stage_editorial_read('P23','en'))<>1 or public.eoh_stage_editorial_read('P23','tr')<>'[]'::jsonb then raise exception 'story/language';end if;
 if jsonb_array_length(public.eoh_stage_editorial_read('P24','en'))<>1 or public.eoh_stage_editorial_read('P24','en')->0->'body' is distinct from 'null'::jsonb then raise exception 'paid text leak';end if;
 if public.eoh_stage_editorial_read('P23','en')::text ~ 'evidence|rights_basis|owner|TEST private proof' then raise exception 'private proof accessible';end if;
 r:=public.eoh_stage_editorial_handoff(social,1);if r->>'platform'<>'x' or r->>'delivery_enabled'<>'false' or r::text~'evidence|TEST private proof' then raise exception 'handoff';end if;
 d:=jsonb_build_object('channel','P21','entry',social,'entry_version',1,'starts_at',t);
 r:=public.eoh_stage_editorial_change('slot.create',req,d);slot:=(r->>'target')::uuid;
 if r is distinct from public.eoh_stage_editorial_change('slot.create',req,d) then raise exception 'replay';end if;
 begin perform public.eoh_stage_editorial_change('slot.create',req,d||'{"entry_version":2}');raise exception 'modified replay';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_editorial_change('slot.create',gen_random_uuid(),d);raise exception 'duplicate slot';exception when insufficient_privilege then null;end;
 perform public.eoh_stage_editorial_change('slot.cancel',gen_random_uuid(),jsonb_build_object('channel','P21','id',slot,'expected',1));
 d:=jsonb_build_object('channel','P25','entry',nomination,'entry_version',1,'period',p,'expected',0);
 perform set_config('request.jwt.claim.sub',limited::text,true);begin perform public.eoh_stage_editorial_change('honour.select',gen_random_uuid(),d);raise exception 'cross scope';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',pub::text,true);perform public.eoh_stage_editorial_change('honour.select',gen_random_uuid(),d);perform public.eoh_stage_editorial_change('honour.select',gen_random_uuid(),jsonb_set(d,'{period}',to_jsonb(y)));
 if jsonb_array_length(public.eoh_stage_editorial_read('P25','en'))<>2 then raise exception 'honour archive';end if;
 begin perform public.eoh_stage_editorial_change('honour.select',gen_random_uuid(),d||'{"expected":1}');raise exception 'duplicate selection';exception when insufficient_privilege then null;end;
 perform public.eoh_stage_editorial_change('honour.withdraw',gen_random_uuid(),jsonb_build_object('channel','P25','period',p,'expected',1));
 if jsonb_array_length(public.eoh_stage_editorial_read('P25','en'))<>1 then raise exception 'withdrawal';end if;
 begin perform public.eoh_stage_editorial_change('external.send',gen_random_uuid(),'{"channel":"P21"}');raise exception 'external send';exception when insufficient_privilege then null;end;
 -- Shared withdrawal invalidates specialized records even without direct editorial changes.
 r:=public.eoh_stage_editorial_snapshot();item:=(select (x->'record'->>'item')::uuid from jsonb_array_elements(r->'entries') x where x->'record'->>'id'=social::text);
 perform public.eoh_stage_shared_change('content.withdraw',item,4,gen_random_uuid(),'{}');
 begin perform public.eoh_stage_editorial_handoff(social,1);raise exception 'withdrawn export';exception when insufficient_privilege then null;end;
 execute 'reset role';
 if (select count(*) from eoh_stage_editorial_private.events)<>9 then raise exception 'audit count';end if;
end$$;
select 'P21_P25_EDITORIAL_ROLLBACK_ACCEPTANCE_OK' as result;
rollback;
