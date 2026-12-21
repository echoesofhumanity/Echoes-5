-- NOT EXECUTED. Isolated staging metadata inspection only, after separate activation approval.
-- No application rows, auth users, files, keys, mutations or production configuration.
begin read only;

select n.nspname as schema_name, c.relname as relation_name, c.relkind,
       c.relrowsecurity, c.relforcerowsecurity, c.reloptions
from pg_catalog.pg_class c
join pg_catalog.pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relname in ('content_items', 'public_content_items');

select table_schema, table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public' and table_name in ('content_items', 'public_content_items')
order by table_name, ordinal_position;

select table_schema, table_name, grantee, privilege_type
from information_schema.table_privileges
where table_schema = 'public' and table_name in ('content_items', 'public_content_items')
order by table_name, grantee, privilege_type;

select table_schema, table_name, column_name, grantee, privilege_type
from information_schema.column_privileges
where table_schema = 'public' and table_name in ('content_items', 'public_content_items')
order by table_name, column_name, grantee, privilege_type;

select schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_catalog.pg_policies
where schemaname = 'public' and tablename = 'content_items'
order by policyname;

rollback;
