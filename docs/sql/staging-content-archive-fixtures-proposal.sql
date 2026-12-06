-- NOT EXECUTED. Archive ONLY the three approved, reserved synthetic fixtures.
-- No row deletion. After archiving, the anonymous HTTP result should be empty.
begin;
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then
  raise exception 'Explicit isolated staging acknowledgement required';
 end if;
end $$;
update public.content_items set status='archived',published_at=null,updated_at=now()
where synthetic_only and (
 (id='e0e00000-0000-4000-8000-000000000001' and title='SYNTHETIC HTTP ACCEPTANCE EN') or
 (id='e0e00000-0000-4000-8000-000000000002' and title='SYNTHETIC HTTP PRIVATE DRAFT') or
 (id='e0e00000-0000-4000-8000-000000000003' and title='SYNTHETIC HTTP ACCEPTANCE AR')
);
commit;
