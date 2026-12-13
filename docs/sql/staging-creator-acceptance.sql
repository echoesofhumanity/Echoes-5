-- Rollback-only DB authorization/transition tests; no real Auth users.
begin;
do $$ begin
 if exists(select 1 from public.eoh_stage_creator_editors where user_id in ('e1e10000-0000-4000-8000-000000000001','e1e10000-0000-4000-8000-000000000002')) or exists(select 1 from public.eoh_stage_creator_submissions where id='e1e10000-0000-4000-8000-000000000010') then raise exception 'Fixture collision'; end if;
end; $$;
insert into public.eoh_stage_creator_editors(user_id,active,can_submit) values('e1e10000-0000-4000-8000-000000000001',true,true),('e1e10000-0000-4000-8000-000000000002',true,false);
set local role anon;
do $$ begin
 begin perform public.eoh_stage_creator_save('submit',gen_random_uuid(),null,gen_random_uuid(),'{}');raise exception 'Anonymous RPC allowed';exception when insufficient_privilege then null;end;
 begin perform id from public.eoh_stage_creator_submissions;raise exception 'Anonymous private read allowed';exception when insufficient_privilege then null;end;
end; $$;
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000099',true);
set local role authenticated;
do $$ begin
 if exists(select 1 from public.eoh_stage_creator_editors) then raise exception 'Other membership exposed'; end if;
 begin perform public.eoh_stage_creator_save('submit',gen_random_uuid(),null,gen_random_uuid(),'{}');raise exception 'Unregistered identity accepted';exception when insufficient_privilege then null;end;
end; $$;
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$ declare a jsonb;b jsonb;begin
 a:=public.eoh_stage_creator_save('submit','e1e10000-0000-4000-8000-000000000010',null,'e1e10000-0000-4000-8000-000000000011','{"title":"SYNTHETIC CREATOR ACCEPTANCE","body":"Synthetic text only","language":"en","synthetic_confirmation":"SYNTHETIC ONLY"}');
 b:=public.eoh_stage_creator_save('submit','e1e10000-0000-4000-8000-000000000010',null,'e1e10000-0000-4000-8000-000000000011','{"title":"SYNTHETIC CREATOR ACCEPTANCE","body":"Synthetic text only","language":"en","synthetic_confirmation":"SYNTHETIC ONLY"}');
 if a<>b or a->>'status'<>'submitted' then raise exception 'Create/replay failed';end if;
 begin perform public.eoh_stage_creator_save('submit','e1e10000-0000-4000-8000-000000000010',null,'e1e10000-0000-4000-8000-000000000011','{}');raise exception 'Conflicting replay allowed';exception when raise_exception then if sqlerrm<>'Idempotency conflict' then raise;end if;end;
 begin update public.eoh_stage_creator_submissions set status='approved';raise exception 'Direct write allowed';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_creator_review('in_review','e1e10000-0000-4000-8000-000000000010',1,gen_random_uuid(),'{}');raise exception 'Self review allowed';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_creator_save('reserve_file','e1e10000-0000-4000-8000-000000000010',1,gen_random_uuid(),'{"mime_type":"application/pdf","size_bytes":10485761}');raise exception 'Oversize file accepted';exception when raise_exception then if sqlerrm<>'File too large' then raise;end if;end;
 begin perform public.eoh_stage_creator_save('reserve_file','e1e10000-0000-4000-8000-000000000010',1,gen_random_uuid(),'{"mime_type":"application/x-executable","size_bytes":10}');raise exception 'Invalid MIME accepted';exception when check_violation then null;end;
end; $$;
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000002',true);
set local role authenticated;
do $$ begin
 begin perform public.eoh_stage_creator_publish('publish','e1e10000-0000-4000-8000-000000000010',1,gen_random_uuid(),'{}');raise exception 'Unapproved publication allowed';exception when raise_exception then if sqlerrm<>'Reviewed publication transition required' then raise;end if;end;
 perform public.eoh_stage_creator_review('in_review','e1e10000-0000-4000-8000-000000000010',1,gen_random_uuid(),'{}');
 begin perform public.eoh_stage_creator_review('approved','e1e10000-0000-4000-8000-000000000010',1,gen_random_uuid(),'{}');raise exception 'Stale update allowed';exception when serialization_failure then null;end;
 perform public.eoh_stage_creator_review('revision_requested','e1e10000-0000-4000-8000-000000000010',2,gen_random_uuid(),'{}');
end; $$;
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000001',true);
set local role authenticated;
select public.eoh_stage_creator_save('revise','e1e10000-0000-4000-8000-000000000010',3,gen_random_uuid(),'{"body":"Synthetic revised body"}');
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000002',true);
set local role authenticated;
select public.eoh_stage_creator_review('in_review','e1e10000-0000-4000-8000-000000000010',4,gen_random_uuid(),'{}');
select public.eoh_stage_creator_review('approved','e1e10000-0000-4000-8000-000000000010',5,gen_random_uuid(),'{}');
select public.eoh_stage_creator_publish('publish','e1e10000-0000-4000-8000-000000000010',6,'e1e10000-0000-4000-8000-000000000012','{}');
select public.eoh_stage_creator_publish('publish','e1e10000-0000-4000-8000-000000000010',6,'e1e10000-0000-4000-8000-000000000012','{}');
reset role;
set local role anon;
do $$ begin if (select count(*) from public.public_content_items where title='SYNTHETIC CREATOR ACCEPTANCE' and body='Synthetic revised body')<>1 then raise exception 'Publication projection failed'; end if;end; $$;
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000099',true);
set local role authenticated;
do $$ begin if exists(select 1 from public.eoh_stage_creator_submissions where id='e1e10000-0000-4000-8000-000000000010') then raise exception 'Other creator record exposed'; end if;end; $$;
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000002',true);
set local role authenticated;
select public.eoh_stage_creator_publish('withdraw','e1e10000-0000-4000-8000-000000000010',7,gen_random_uuid(),'{}');
reset role;
set local role anon;
do $$ begin if exists(select 1 from public.public_content_items where title='SYNTHETIC CREATOR ACCEPTANCE') then raise exception 'Withdrawal failed'; end if;end; $$;
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000001',true);
set local role authenticated;
select public.eoh_stage_creator_save('submit','e1e10000-0000-4000-8000-000000000020',null,gen_random_uuid(),'{"title":"SYNTHETIC FILE INTENT","body":"Synthetic text only","language":"en","synthetic_confirmation":"SYNTHETIC ONLY"}');
do $$ declare a jsonb;b jsonb;r uuid:=gen_random_uuid();begin
 a:=public.eoh_stage_creator_save('reserve_file','e1e10000-0000-4000-8000-000000000020',1,r,'{"mime_type":"text/plain","size_bytes":10}');
 b:=public.eoh_stage_creator_save('reserve_file','e1e10000-0000-4000-8000-000000000020',1,r,'{"mime_type":"text/plain","size_bytes":10}');
 if a<>b or a->>'file_id' is null then raise exception 'File intent replay failed';end if;
 begin perform public.eoh_stage_creator_save('reserve_file','e1e10000-0000-4000-8000-000000000020',1,gen_random_uuid(),'{"mime_type":"text/plain","size_bytes":10}');raise exception 'Duplicate file intent accepted';exception when raise_exception then if sqlerrm<>'File already reserved; resume existing intent' then raise;end if;end;
 begin perform public.eoh_stage_creator_save('confirm_file','e1e10000-0000-4000-8000-000000000020',1,gen_random_uuid(),'{}');raise exception 'Missing upload marked complete';exception when raise_exception then if sqlerrm<>'Uploaded object metadata not verified' then raise;end if;end;
end; $$;
reset role;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000002',true);
set local role authenticated;
select public.eoh_stage_creator_review('in_review','e1e10000-0000-4000-8000-000000000020',1,gen_random_uuid(),'{}');
do $$ begin
 begin perform public.eoh_stage_creator_review('approved','e1e10000-0000-4000-8000-000000000020',2,gen_random_uuid(),'{}');raise exception 'Unverified file approved';exception when raise_exception then if sqlerrm<>'Unverified file prevents approval' then raise;end if;end;
end; $$;
reset role;
rollback;
