-- NOT EXECUTED. Only isolated staging after schema/test-data approval.
-- Run AFTER the rollback-only SQL acceptance; reserved IDs must not already exist.
begin;
do $$ begin
 if current_setting('echoes.staging_confirmation',true) is distinct from 'ymxpbkviadypsvahrqwt' then
  raise exception 'Explicit isolated staging acknowledgement required';
 end if;
end $$;
insert into public.content_items (id,title,summary,body,status,language,review_approved,published_at,file_path)
values
 ('e0e00000-0000-4000-8000-000000000001','SYNTHETIC HTTP ACCEPTANCE EN','Synthetic data only','No real person or production content.','published','en',true,now(),'PRIVATE-SYNTHETIC-MARKER'),
 ('e0e00000-0000-4000-8000-000000000002','SYNTHETIC HTTP PRIVATE DRAFT','Must not be public','Private fixture only.','draft','en',false,null,'PRIVATE-SYNTHETIC-MARKER'),
 ('e0e00000-0000-4000-8000-000000000003','SYNTHETIC HTTP ACCEPTANCE AR','بيانات اصطناعية فقط','هذا نص اختبار وليس محتوى حقيقيًا.','published','ar',true,now(),'PRIVATE-SYNTHETIC-MARKER');
commit;
