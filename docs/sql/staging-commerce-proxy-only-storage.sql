-- Tighten ONLY our newly installed synthetic commerce policy.
-- Cached responses from the retired endpoint can survive until the old JWT expires.
do $$ begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='eoh_stage_commerce_entitled_read' and cmd='SELECT' and roles=array['authenticated']::name[] and qual like '%eoh-stage-commerce-synthetic%' and qual like '%can_read_object%') then raise exception 'expected synthetic policy missing';end if;
end $$;
alter policy eoh_stage_commerce_entitled_read on storage.objects using(false);
-- All new customer downloads must use eoh-stage-commerce-download, which checks
-- current Auth identity and the user-scoped library RPC before AND after fetching.
-- No existing creator bucket policy or global Auth configuration is changed.
