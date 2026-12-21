-- Isolated staging continuation of authorized new home-card objects only.
-- No Storage/Auth/global security/existing Creator policies are altered.
begin;
set local echoes.staging_confirmation='ymxpbkviadypsvahrqwt';
do $$ begin
 if to_regclass('public.eoh_stage_home_cards') is null or exists(select 1 from information_schema.columns where table_schema='public' and table_name='eoh_stage_home_cards' and column_name='cover_png') then raise exception 'Expected installed card schema without covers'; end if;
end $$;
create function eoh_stage_cards_private.valid_cover(p text) returns boolean language plpgsql immutable strict set search_path='' as $$
declare b bytea; w bigint; h bigint;
begin
 if length(p)>174764 then return false; end if;
 b:=decode(p,'base64');
 if octet_length(b)<57 or octet_length(b)>131072 or replace(encode(b,'base64'),E'\n','')<>p then return false; end if;
 if encode(substring(b from 1 for 8),'hex')<>'89504e470d0a1a0a' or encode(substring(b from 9 for 8),'hex')<>'0000000d49484452' or encode(substring(b from octet_length(b)-11 for 12),'hex')<>'0000000049454e44ae426082' then return false; end if;
 w:=get_byte(b,16)::bigint*16777216+get_byte(b,17)*65536+get_byte(b,18)*256+get_byte(b,19);
 h:=get_byte(b,20)::bigint*16777216+get_byte(b,21)*65536+get_byte(b,22)*256+get_byte(b,23);
 return w between 1 and 1200 and h between 1 and 675;
exception when others then return false;
end $$;
revoke all on function eoh_stage_cards_private.valid_cover(text) from public,anon,authenticated,service_role;
alter table public.eoh_stage_home_cards add column cover_png text check(cover_png is null or eoh_stage_cards_private.valid_cover(cover_png));
-- Column-only extension to the already authorized new card projection.
grant select(cover_png) on public.eoh_stage_home_cards to anon;
create or replace view public.eoh_stage_public_home_cards with(security_invoker=true,security_barrier=true) as select id,title,summary,language,target,position,status,cover_png from public.eoh_stage_home_cards where status='published';
create function eoh_stage_cards_private.cover(p_id uuid,p_expected integer,p_request uuid,p_png text) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c public.eoh_stage_home_cards; e public.eoh_stage_home_card_events; old jsonb; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array('cover',p_id,p_expected,p_png)::text,'UTF8')),'hex');
begin
 if u is null or p_id is null or p_request is null or not exists(select 1 from public.eoh_stage_creator_editors where user_id=u and can_submit and synthetic_only) then raise exception 'Synthetic author required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_home_card_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Replay conflict'; end if; return e.result; end if;
 select * into c from public.eoh_stage_home_cards where id=p_id for update;
 if not found or c.owner_id<>u or c.status<>'draft' then raise exception 'Own draft required' using errcode='42501'; end if;
 if c.version is distinct from p_expected then raise exception 'Stale cover version' using errcode='40001'; end if;
 if p_png is not null and not eoh_stage_cards_private.valid_cover(p_png) then raise exception 'Invalid PNG cover'; end if;
 old:=to_jsonb(c);
 update public.eoh_stage_home_cards set cover_png=p_png,version=version+1,updated_at=now() where id=p_id returning * into c;
 result:=jsonb_build_object('id',c.id,'status',c.status,'version',c.version);
 insert into public.eoh_stage_home_card_events(request_id,actor_id,card_id,fingerprint,result,previous_record) values(p_request,u,p_id,fp,result,old);
 return result;
end $$;
revoke all on function eoh_stage_cards_private.cover(uuid,integer,uuid,text) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_cards_private.cover(uuid,integer,uuid,text) to authenticated;
create function public.eoh_stage_home_card_cover(p_id uuid,p_expected integer,p_request uuid,p_png text) returns jsonb language sql security invoker set search_path='' as $$select eoh_stage_cards_private.cover(p_id,p_expected,p_request,p_png)$$;
revoke all on function public.eoh_stage_home_card_cover(uuid,integer,uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.eoh_stage_home_card_cover(uuid,integer,uuid,text) to authenticated;
commit;
