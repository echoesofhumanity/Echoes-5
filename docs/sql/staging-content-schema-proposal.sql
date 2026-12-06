-- DESIGN PROPOSAL, NOT APPLIED. Not a generated Supabase migration.
-- Only the isolated project ymxpbkviadypsvahrqwt, after explicit schema/permission approval.
-- CLI/PostgreSQL are unavailable locally; SQL execution acceptance remains pending.
-- The runner must independently verify its MCP project binding. This setting is only
-- an accidental-execution acknowledgement, not a database identity/security check.
begin;
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then
  raise exception 'Explicit isolated staging acknowledgement required';
 end if;
 if to_regclass('public.content_items') is not null or to_regclass('public.public_content_items') is not null then
  raise exception 'Existing object detected; refusing replacement';
 end if;
end $$;

create table public.content_items (
 id uuid primary key default gen_random_uuid(),
 title text not null check (length(btrim(title)) between 1 and 500),
 slug text unique, subtitle text,
 summary text check (length(summary)<=10000),
 body text check (length(body)<=200000),
 type text not null default 'story' check (type in ('story','essay','manifesto','poetry','audio','visual','technical','blueprint')),
 status text not null default 'draft' check (status in ('draft','review','published','archived')),
 language text check (language in ('en','tr','ru','de','es','fr','pt','zh','ar')),
 region_code text, category_id uuid, tags text[] not null default '{}',
 cover_image_url text, file_path text, featured boolean not null default false,
 views_count bigint not null default 0 check (views_count>=0),
 published_at timestamptz, created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(), translation_group_id uuid,
 synthetic_only boolean not null default true check (synthetic_only),
 review_approved boolean not null default false,
 check (status<>'published' or (review_approved and published_at is not null and language is not null))
);

-- All revocations below affect ONLY the just-created table, never existing objects.
revoke all on table public.content_items from public, anon, authenticated, service_role;
alter table public.content_items enable row level security;
create policy synthetic_published_reader on public.content_items for select to anon
 using (synthetic_only and review_approved and status='published' and published_at is not null and language is not null);
-- security_invoker requires underlying column privileges; never grant table SELECT.
grant select (id,title,summary,body,type,status,language,published_at) on public.content_items to anon;

create view public.public_content_items with (security_invoker=true,security_barrier=true) as
 select id,title,summary,body,type,status,language,published_at
 from public.content_items where status='published';
revoke all on table public.public_content_items from public,anon,authenticated,service_role;
grant select on table public.public_content_items to anon;
comment on table public.content_items is 'ISOLATED SYNTHETIC CONTENT ONLY; no production data or user writer permission';
comment on view public.public_content_items is 'ISOLATED reader projection; no production release approval';
commit;
