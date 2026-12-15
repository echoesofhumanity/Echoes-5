-- REVIEWABLE PROPOSAL ONLY. NOT APPLIED. Only isolated ymxpbkviadypsvahrqwt.
-- New objects only. No existing policy, membership, bucket, function or row changes.
-- New scoped grants/RLS need explicit approval under the user's security freeze.
begin;
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then raise exception 'Staging acknowledgement required'; end if;
 if to_regclass('public.eoh_stage_home_cards') is not null or to_regclass('public.eoh_stage_home_card_events') is not null or to_regnamespace('eoh_stage_cards_private') is not null then raise exception 'Existing objects; refusing replacement'; end if;
 if to_regclass('public.eoh_stage_creator_editors') is null then raise exception 'Existing staging memberships required'; end if;
end $$;
create schema eoh_stage_cards_private;
revoke all on schema eoh_stage_cards_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_cards_private to authenticated;
create table public.eoh_stage_home_cards(
 id uuid primary key,owner_id uuid not null,
 title text not null check(length(btrim(title)) between 1 and 160),summary text not null default '' check(length(summary)<=1000),
 language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 target text not null check(target in ('about.html','academy.html','media.html','radio.html','marketplace.html','merchandise.html','stories.html')),
 position integer not null check(position between 0 and 999),
 status text not null default 'draft' check(status in ('draft','review','approved','published','archived')),
 version integer not null default 1 check(version>0),reviewer_id uuid,publisher_id uuid,
 synthetic_only boolean not null default true check(synthetic_only),updated_at timestamptz not null default now(),
 check(status not in ('approved','published') or (reviewer_id is not null and reviewer_id<>owner_id)),
 check(status<>'published' or (publisher_id is not null and publisher_id<>owner_id))
);
create table public.eoh_stage_home_card_events(
 request_id uuid primary key,actor_id uuid not null,card_id uuid not null references public.eoh_stage_home_cards(id),
 fingerprint text not null,result jsonb not null,previous_record jsonb,created_at timestamptz not null default now()
);
revoke all on public.eoh_stage_home_cards,public.eoh_stage_home_card_events from public,anon,authenticated,service_role;
alter table public.eoh_stage_home_cards enable row level security;
alter table public.eoh_stage_home_card_events enable row level security;
-- Anonymous callers receive only whitelisted columns on published records.
create policy stage_home_cards_public on public.eoh_stage_home_cards for select to anon using(status='published' and synthetic_only);
create policy stage_home_cards_member on public.eoh_stage_home_cards for select to authenticated using(owner_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors m where m.user_id=(select auth.uid()) and m.active and m.synthetic_only));
create policy stage_home_card_events_member on public.eoh_stage_home_card_events for select to authenticated using(actor_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors m where m.user_id=(select auth.uid()) and m.active and m.synthetic_only));
grant select on public.eoh_stage_home_cards,public.eoh_stage_home_card_events to authenticated;
grant select(id,title,summary,language,target,position,status) on public.eoh_stage_home_cards to anon;
create view public.eoh_stage_public_home_cards with(security_invoker=true,security_barrier=true) as select id,title,summary,language,target,position,status from public.eoh_stage_home_cards where status='published';
revoke all on public.eoh_stage_public_home_cards from public,anon,authenticated,service_role;
grant select on public.eoh_stage_public_home_cards to anon;
create function eoh_stage_cards_private.change(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c public.eoh_stage_home_cards; e public.eoh_stage_home_card_events; prior jsonb; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex'); can_write boolean; can_review boolean;
begin
 if u is null or p_id is null or p_request is null or p_action is null or p_data is null then raise exception 'Identity and request required' using errcode='42501'; end if;
 select can_submit,active into can_write,can_review from public.eoh_stage_creator_editors where user_id=u and synthetic_only;
 if coalesce(can_write,false)=false and coalesce(can_review,false)=false then raise exception 'Staging membership required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_home_card_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Replay conflict'; end if; return e.result; end if;
 if p_action='create' then
  if not coalesce(can_write,false) or p_expected is not null or p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' then raise exception 'Synthetic author acknowledgement required' using errcode='42501'; end if;
  insert into public.eoh_stage_home_cards(id,owner_id,title,summary,language,target,position) values(p_id,u,p_data->>'title',coalesce(p_data->>'summary',''),p_data->>'language',p_data->>'target',(p_data->>'order')::integer) returning * into c;
 else
  select * into c from public.eoh_stage_home_cards where id=p_id for update;
  if not found or (c.owner_id<>u and not coalesce(can_review,false)) then raise exception 'Card access denied' using errcode='42501'; end if;
  if c.version is distinct from p_expected then raise exception 'Stale card version' using errcode='40001'; end if;
  prior:=to_jsonb(c);
  if p_action='edit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
   update public.eoh_stage_home_cards set title=p_data->>'title',summary=coalesce(p_data->>'summary',''),language=p_data->>'language',target=p_data->>'target',position=(p_data->>'order')::integer where id=p_id;
  elsif p_action='submit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
   update public.eoh_stage_home_cards set status='review',reviewer_id=null,publisher_id=null where id=p_id;
  elsif p_action='return' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
   update public.eoh_stage_home_cards set status='draft',reviewer_id=null,publisher_id=null where id=p_id;
  elsif p_action='approve' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
   update public.eoh_stage_home_cards set status='approved',reviewer_id=u where id=p_id;
  elsif p_action='publish' and c.owner_id<>u and coalesce(can_review,false) and c.status='approved' then
   update public.eoh_stage_home_cards set status='published',publisher_id=u where id=p_id;
  elsif p_action='withdraw' and c.owner_id<>u and coalesce(can_review,false) and c.status='published' then
   update public.eoh_stage_home_cards set status='archived' where id=p_id;
  else raise exception 'Invalid card transition or independent reviewer required' using errcode='42501'; end if;
  update public.eoh_stage_home_cards set version=version+1,updated_at=now() where id=p_id returning * into c;
 end if;
 result:=jsonb_build_object('id',c.id,'status',c.status,'version',c.version);
 insert into public.eoh_stage_home_card_events(request_id,actor_id,card_id,fingerprint,result,previous_record) values(p_request,u,p_id,fp,result,prior);
 return result;
end $$;
revoke all on function eoh_stage_cards_private.change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_cards_private.change(text,uuid,integer,uuid,jsonb) to authenticated;
create function public.eoh_stage_home_card_change(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$ select eoh_stage_cards_private.change(p_action,p_id,p_expected,p_request,p_data) $$;
revoke all on function public.eoh_stage_home_card_change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.eoh_stage_home_card_change(text,uuid,integer,uuid,jsonb) to authenticated;
create index stage_home_card_public_order on public.eoh_stage_home_cards(language,position,id) where status='published';
create index stage_home_card_owner on public.eoh_stage_home_cards(owner_id);
create index stage_home_card_event_card on public.eoh_stage_home_card_events(card_id);
commit;
