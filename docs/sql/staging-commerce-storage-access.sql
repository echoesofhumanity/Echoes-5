-- Fresh installation: private commerce bytes are served only through the authenticated Edge proxy.
-- Historical initial direct-read policy was retired after real refund/cache failure.
do $$ begin
 if not exists(select 1 from storage.buckets where id='eoh-stage-commerce-synthetic' and public=false and file_size_limit=10485760 and allowed_mime_types=array['text/plain']::text[]) then raise exception 'approved private bucket configuration missing';end if;
 if exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='eoh_stage_commerce_entitled_read') then raise exception 'commerce storage policy collision';end if;
end $$;
create policy eoh_stage_commerce_entitled_read on storage.objects for select to authenticated using(false);
