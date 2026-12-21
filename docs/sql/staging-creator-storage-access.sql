begin;
do $$ begin
 if not exists(select 1 from storage.buckets where id='eoh-stage-creator-synthetic' and not public and file_size_limit=10485760) then raise exception 'Expected private synthetic bucket missing'; end if;
 if exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname in ('eoh_stage_creator_object_insert','eoh_stage_creator_object_read')) then raise exception 'Policy collision';end if;
end; $$;
create policy eoh_stage_creator_object_insert on storage.objects for insert to authenticated
 with check(bucket_id='eoh-stage-creator-synthetic' and owner_id=(select auth.uid())::text
 and exists(select 1 from public.eoh_stage_creator_files f join public.eoh_stage_creator_submissions s on s.id=f.submission_id where f.path=name and f.creator_id=(select auth.uid()) and f.state='reserved' and f.size_bytes<=10485760 and s.synthetic_only and s.status in ('submitted','revision_requested'))
 and exists(select 1 from public.eoh_stage_creator_editors where user_id=(select auth.uid()) and can_submit and synthetic_only));
create policy eoh_stage_creator_object_read on storage.objects for select to authenticated
 using(bucket_id='eoh-stage-creator-synthetic' and exists(select 1 from public.eoh_stage_creator_files f where f.path=name and (f.creator_id=(select auth.uid()) or exists(select 1 from public.eoh_stage_creator_editors where user_id=(select auth.uid()) and active and synthetic_only))));
commit;
