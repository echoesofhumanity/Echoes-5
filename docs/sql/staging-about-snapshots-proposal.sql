-- P02 REVIEWABLE PROPOSAL ONLY. NOT APPLIED. Only isolated ymxpbkviadypsvahrqwt.
-- Requires separate authorization: the prior permission was limited to new home-card objects.
-- New objects only. No existing policy, membership, bucket, function or row changes.
-- New scoped grants/RLS need explicit approval under the user's security freeze.
begin;
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then raise exception 'Staging acknowledgement required'; end if;
 if to_regclass('public.eoh_stage_about_snapshots') is not null or to_regclass('public.eoh_stage_about_events') is not null or to_regnamespace('eoh_stage_about_private') is not null then raise exception 'Existing objects; refusing replacement'; end if;
 if to_regclass('public.eoh_stage_creator_editors') is null then raise exception 'Existing staging memberships required'; end if;
end $$;
create schema eoh_stage_about_private;
revoke all on schema eoh_stage_about_private from public,anon,authenticated,service_role;
grant usage on schema eoh_stage_about_private to authenticated;
create function eoh_stage_about_private.valid_fields(p jsonb) returns boolean language plpgsql immutable strict set search_path='' as $$
declare allowed text[]:=array['hero.text01','hero.text02','hero.text03','section01.text04','section01.text05','section01.text06','section01.text07','section01.text08','section01.text09','section01.text10','section01.text11','section01.text12','section01.text13','section01.text14','section01.text15','section02.text16','section02.text17','section02.text18','section02.text19','section02.text20','section02.text21','section02.text22','section02.text23','section02.text24','section02.text25','section02.text26','section03.text27','section03.text28','section03.text29','section03.text30','section03.text31','section03.text32','section03.text33','section03.text34','section03.text35','section03.text36','section03.text37','cta.text38','cta.text39','cta.text40','cta.text41','cta.text42']; k text;
begin
 if jsonb_typeof(p)<>'object' or octet_length(p::text)>900000 then return false;end if;
 if (select count(*) from jsonb_object_keys(p))<>42 then return false;end if;
 foreach k in array allowed loop
  if not(p ? k) or jsonb_typeof(p->k)<>'string' or length(btrim(p->>k)) not between 1 and 5000 then return false;end if;
 end loop;return true;
end $$;
revoke all on function eoh_stage_about_private.valid_fields(jsonb) from public,anon,authenticated,service_role;
create table public.eoh_stage_about_snapshots(
 id uuid primary key,owner_id uuid not null,
 fields jsonb not null check(eoh_stage_about_private.valid_fields(fields)),
 language text not null check(language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 status text not null default 'draft' check(status in ('draft','review','approved','published','archived')),
 version integer not null default 1 check(version>0),reviewer_id uuid,publisher_id uuid,
 synthetic_only boolean not null default true check(synthetic_only),updated_at timestamptz not null default now(),
 check(status not in ('approved','published') or (reviewer_id is not null and reviewer_id<>owner_id)),
 check(status<>'published' or (publisher_id is not null and publisher_id<>owner_id))
);
create table public.eoh_stage_about_events(
 request_id uuid primary key,actor_id uuid not null,card_id uuid not null references public.eoh_stage_about_snapshots(id),
 fingerprint text not null,result jsonb not null,previous_record jsonb,created_at timestamptz not null default now()
);
revoke all on public.eoh_stage_about_snapshots,public.eoh_stage_about_events from public,anon,authenticated,service_role;
alter table public.eoh_stage_about_snapshots enable row level security;
alter table public.eoh_stage_about_events enable row level security;
-- Anonymous callers receive only whitelisted columns on published records.
create policy stage_abouts_public on public.eoh_stage_about_snapshots for select to anon using(status='published' and synthetic_only);
create policy stage_abouts_member on public.eoh_stage_about_snapshots for select to authenticated using(owner_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors m where m.user_id=(select auth.uid()) and m.active and m.synthetic_only));
create policy stage_about_events_member on public.eoh_stage_about_events for select to authenticated using(actor_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors m where m.user_id=(select auth.uid()) and m.active and m.synthetic_only));
grant select on public.eoh_stage_about_snapshots,public.eoh_stage_about_events to authenticated;
grant select(id,language,status,version,fields) on public.eoh_stage_about_snapshots to anon;
create view public.eoh_stage_public_about with(security_invoker=true,security_barrier=true) as select id,language,status,version,fields from public.eoh_stage_about_snapshots where status='published';
revoke all on public.eoh_stage_public_about from public,anon,authenticated,service_role;
grant select on public.eoh_stage_public_about to anon;
create function eoh_stage_about_private.change(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); c public.eoh_stage_about_snapshots; e public.eoh_stage_about_events; prior jsonb; result jsonb; fp text:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex'); can_write boolean; can_review boolean;
begin
 if u is null or p_id is null or p_request is null or p_action is null or p_data is null then raise exception 'Identity and request required' using errcode='42501'; end if;
 select can_submit,active into can_write,can_review from public.eoh_stage_creator_editors where user_id=u and synthetic_only;
 if coalesce(can_write,false)=false and coalesce(can_review,false)=false then raise exception 'Staging membership required' using errcode='42501'; end if;
 perform pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 select * into e from public.eoh_stage_about_events where request_id=p_request;
 if found then if e.actor_id<>u or e.fingerprint<>fp then raise exception 'Replay conflict'; end if; return e.result; end if;
 if p_action='create' then
  if not coalesce(can_write,false) or p_expected is not null or p_data->>'synthetic_confirmation' is distinct from 'SYNTHETIC ONLY' then raise exception 'Synthetic author acknowledgement required' using errcode='42501'; end if;
  insert into public.eoh_stage_about_snapshots(id,owner_id,fields,language) values(p_id,u,p_data->'fields',p_data->>'language') returning * into c;
 else
  select * into c from public.eoh_stage_about_snapshots where id=p_id for update;
  if not found or (c.owner_id<>u and not coalesce(can_review,false)) then raise exception 'Card access denied' using errcode='42501'; end if;
  if c.version is distinct from p_expected then raise exception 'Stale card version' using errcode='40001'; end if;
  prior:=to_jsonb(c);
  if p_action='edit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
   update public.eoh_stage_about_snapshots set fields=p_data->'fields',language=p_data->>'language' where id=p_id;
  elsif p_action='submit' and c.owner_id=u and coalesce(can_write,false) and c.status='draft' then
   update public.eoh_stage_about_snapshots set status='review',reviewer_id=null,publisher_id=null where id=p_id;
  elsif p_action='return' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
   update public.eoh_stage_about_snapshots set status='draft',reviewer_id=null,publisher_id=null where id=p_id;
  elsif p_action='approve' and c.owner_id<>u and coalesce(can_review,false) and c.status='review' then
   update public.eoh_stage_about_snapshots set status='approved',reviewer_id=u where id=p_id;
  elsif p_action='publish' and c.owner_id<>u and coalesce(can_review,false) and c.status='approved' then
   update public.eoh_stage_about_snapshots set status='published',publisher_id=u where id=p_id;
  elsif p_action='withdraw' and c.owner_id<>u and coalesce(can_review,false) and c.status='published' then
   update public.eoh_stage_about_snapshots set status='archived' where id=p_id;
  else raise exception 'Invalid card transition or independent reviewer required' using errcode='42501'; end if;
  update public.eoh_stage_about_snapshots set version=version+1,updated_at=now() where id=p_id returning * into c;
 end if;
 result:=jsonb_build_object('id',c.id,'status',c.status,'version',c.version);
 insert into public.eoh_stage_about_events(request_id,actor_id,card_id,fingerprint,result,previous_record) values(p_request,u,p_id,fp,result,prior);
 return result;
end $$;
revoke all on function eoh_stage_about_private.change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function eoh_stage_about_private.change(text,uuid,integer,uuid,jsonb) to authenticated;
create function public.eoh_stage_about_change(p_action text,p_id uuid,p_expected integer,p_request uuid,p_data jsonb) returns jsonb language sql security invoker set search_path='' as $$ select eoh_stage_about_private.change(p_action,p_id,p_expected,p_request,p_data) $$;
revoke all on function public.eoh_stage_about_change(text,uuid,integer,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.eoh_stage_about_change(text,uuid,integer,uuid,jsonb) to authenticated;
create unique index stage_about_published_language on public.eoh_stage_about_snapshots(language) where status='published';
create index stage_about_owner on public.eoh_stage_about_snapshots(owner_id);
create index stage_about_event_card on public.eoh_stage_about_events(card_id);
commit;
