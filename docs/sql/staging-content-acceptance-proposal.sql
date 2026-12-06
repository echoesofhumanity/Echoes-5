-- NOT EXECUTED. Only after the schema proposal is approved/applied in isolated staging.
-- Fixtures and all their edits are rolled back; no DELETE/DROP/TRUNCATE/UPSERT.
begin;
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then
  raise exception 'Explicit isolated staging acknowledgement required';
 end if;
end $$;
insert into public.content_items (id,title,summary,body,status,language,review_approved,published_at,file_path)
 values ('e0e00000-0000-4000-8000-000000000001','SYNTHETIC published','Public fixture','Literal <script>fixture</script>','published','en',true,now(),'PRIVATE-SYNTHETIC-MARKER'),
        ('e0e00000-0000-4000-8000-000000000002','SYNTHETIC draft','Private draft','Do not expose','draft','en',false,null,'PRIVATE-SYNTHETIC-MARKER');
set local role anon;
do $$ declare visible integer; begin
 select count(*) into visible from public.public_content_items where id in ('e0e00000-0000-4000-8000-000000000001','e0e00000-0000-4000-8000-000000000002');
 if visible<>1 then raise exception 'Published/draft isolation failed'; end if;
 begin perform file_path from public.content_items limit 0; raise exception 'Private-column access unexpectedly allowed'; exception when insufficient_privilege then null; end;
 begin insert into public.content_items(title) values ('UNEXPECTED WRITE'); raise exception 'Anonymous write unexpectedly allowed'; exception when insufficient_privilege then null; end;
 begin update public.content_items set title='UNEXPECTED UPDATE' where id='e0e00000-0000-4000-8000-000000000001'; raise exception 'Anonymous update unexpectedly allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
update public.content_items set title='SYNTHETIC edited',updated_at=now() where id='e0e00000-0000-4000-8000-000000000001';
set local role anon;
do $$ begin
 if not exists(select 1 from public.public_content_items where id='e0e00000-0000-4000-8000-000000000001' and title='SYNTHETIC edited') then raise exception 'Publication edit not visible'; end if;
end $$;
reset role;
update public.content_items set status='archived',published_at=null where id='e0e00000-0000-4000-8000-000000000001';
set local role anon;
do $$ begin
 if exists(select 1 from public.public_content_items where id='e0e00000-0000-4000-8000-000000000001') then raise exception 'Withdrawn fixture still visible'; end if;
end $$;
reset role;
set local role authenticated;
do $$ begin
 begin perform id from public.public_content_items limit 0; raise exception 'Unconfigured authenticated reader unexpectedly allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
