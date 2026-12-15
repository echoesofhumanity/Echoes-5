-- NOT EXECUTED. Requires separately approved/installed home-cards proposal.
-- Synthetic identities/records only. All changes roll back. No real Auth users.
begin;
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then raise exception 'Staging acknowledgement required'; end if;
 if exists(select 1 from public.eoh_stage_creator_editors where user_id in ('e1e10000-0000-4000-8000-00000000ca01','e1e10000-0000-4000-8000-00000000ca02')) then raise exception 'Fixture identity collision'; end if;
end $$;
insert into public.eoh_stage_creator_editors(user_id,can_submit,active) values('e1e10000-0000-4000-8000-00000000ca01',true,false),('e1e10000-0000-4000-8000-00000000ca02',false,true);
set local role authenticated;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-00000000ca01',true);
select public.eoh_stage_home_card_change('create','e1e10000-0000-4000-8000-00000000ca10',null,'e1e10000-0000-4000-8000-00000000ca11','{"title":"SYNTHETIC home card","summary":"Test","language":"ar","target":"radio.html","order":1,"synthetic_confirmation":"SYNTHETIC ONLY"}');
-- Identical replay must not create or increment another record.
select public.eoh_stage_home_card_change('create','e1e10000-0000-4000-8000-00000000ca10',null,'e1e10000-0000-4000-8000-00000000ca11','{"title":"SYNTHETIC home card","summary":"Test","language":"ar","target":"radio.html","order":1,"synthetic_confirmation":"SYNTHETIC ONLY"}');
do $$ begin
 if (select version from public.eoh_stage_home_cards where id='e1e10000-0000-4000-8000-00000000ca10')<>1 then raise exception 'Replay changed version'; end if;
 begin update public.eoh_stage_home_cards set title='UNEXPECTED' where id='e1e10000-0000-4000-8000-00000000ca10';raise exception 'Direct write allowed';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_home_card_change('approve','e1e10000-0000-4000-8000-00000000ca10',1,'e1e10000-0000-4000-8000-00000000ca12','{}');raise exception 'Self approval allowed';exception when insufficient_privilege then null;end;
end $$;
-- Persist a real 1x1 PNG derivative; replay must preserve one version increment.
select public.eoh_stage_home_card_cover('e1e10000-0000-4000-8000-00000000ca10',1,'e1e10000-0000-4000-8000-00000000ca18','iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==');
select public.eoh_stage_home_card_cover('e1e10000-0000-4000-8000-00000000ca10',1,'e1e10000-0000-4000-8000-00000000ca18','iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==');
do $$ begin
 if (select version from public.eoh_stage_home_cards where id='e1e10000-0000-4000-8000-00000000ca10')<>2 then raise exception 'Cover replay changed version'; end if;
 begin perform public.eoh_stage_home_card_cover('e1e10000-0000-4000-8000-00000000ca10',2,'e1e10000-0000-4000-8000-00000000ca19','NOT PNG');raise exception 'Invalid cover accepted';exception when raise_exception then if sqlerrm<>'Invalid PNG cover' then raise;end if;end;
end $$;
select public.eoh_stage_home_card_change('submit','e1e10000-0000-4000-8000-00000000ca10',2,'e1e10000-0000-4000-8000-00000000ca13','{}');
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.eoh_stage_public_home_cards where id='e1e10000-0000-4000-8000-00000000ca10') then raise exception 'Unapproved card visible'; end if;
 begin perform owner_id from public.eoh_stage_home_cards limit 0;raise exception 'Private owner readable';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role authenticated;
select set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-00000000ca02',true);
do $$ begin
 begin perform public.eoh_stage_home_card_change('approve','e1e10000-0000-4000-8000-00000000ca10',1,'e1e10000-0000-4000-8000-00000000ca14','{}');raise exception 'Stale version accepted';exception when serialization_failure then null;end;
end $$;
select public.eoh_stage_home_card_change('approve','e1e10000-0000-4000-8000-00000000ca10',3,'e1e10000-0000-4000-8000-00000000ca15','{}');
select public.eoh_stage_home_card_change('publish','e1e10000-0000-4000-8000-00000000ca10',4,'e1e10000-0000-4000-8000-00000000ca16','{}');
reset role;
set local role anon;
do $$ begin
 if (select count(*) from public.eoh_stage_public_home_cards where id='e1e10000-0000-4000-8000-00000000ca10')<>1 then raise exception 'Published card absent'; end if;
 if (select cover_png from public.eoh_stage_public_home_cards where id='e1e10000-0000-4000-8000-00000000ca10') is distinct from 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAX+XDSwAAAABJRU5ErkJggg==' then raise exception 'Published cover mismatch'; end if;
end $$;
reset role;
set local role authenticated;
select public.eoh_stage_home_card_change('withdraw','e1e10000-0000-4000-8000-00000000ca10',5,'e1e10000-0000-4000-8000-00000000ca17','{}');
reset role;
set local role anon;
do $$ begin
 if exists(select 1 from public.eoh_stage_public_home_cards where id='e1e10000-0000-4000-8000-00000000ca10') then raise exception 'Withdrawn card visible'; end if;
end $$;
reset role;
select 'CARD_COVER_ROLLBACK_ACCEPTANCE_OK' as result;
rollback;
