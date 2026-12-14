-- Proxy-only Storage lockdown; SQL role/claim simulation, NOT JWT/Edge HTTP.
-- Requires physical fixture stock available; do not run during an active browser reservation/order.
begin;
select set_config('request.jwt.claim.sub','4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4',true);
select set_config('request.jwt.claims','{"sub":"4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4","role":"authenticated"}',true);
set local role authenticated;
do $$ declare s jsonb; cart jsonb; j jsonb; lib jsonb; oid uuid; lid uuid; path text;begin
 if (select count(*) from storage.objects where bucket_id='eoh-stage-commerce-synthetic')<>0 then raise exception 'file visible before purchase';end if;
 s:=public.eoh_stage_commerce_snapshot();select jsonb_agg(jsonb_build_object('variant_id',x->>'variant_id','quantity',1)) into cart from jsonb_array_elements(s->'products') x;
 j:=public.eoh_stage_commerce_checkout('reserve',gen_random_uuid(),null,0,jsonb_build_object('country','TR','cart',cart));oid:=(j->>'order_id')::uuid;
 j:=public.eoh_stage_commerce_checkout('pay',gen_random_uuid(),oid,1,'{}');
 if (select count(*) from storage.objects where bucket_id='eoh-stage-commerce-synthetic')<>0 then raise exception 'direct storage exposed after purchase';end if;
 lib:=public.eoh_stage_commerce_library();select x->>'line_id',x->>'object_path' into lid,path from jsonb_array_elements(lib->'items') x where x->>'object_path'='fixtures/academy.txt';
 j:=public.eoh_stage_commerce_refund('request',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',lid,'reason','SYNTHETIC storage RLS acceptance'));
 perform set_config('request.jwt.claim.sub','22077804-1872-4a56-9b68-1361a31e4a29',true);perform set_config('request.jwt.claims','{"sub":"22077804-1872-4a56-9b68-1361a31e4a29","role":"authenticated"}',true);
 if (select count(*) from storage.objects where bucket_id='eoh-stage-commerce-synthetic')<>0 then raise exception 'other buyer sees files';end if;
 j:=public.eoh_stage_commerce_refund('approve',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',lid));
 j:=public.eoh_stage_commerce_refund('settle',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',lid,'restock',false));
 perform set_config('request.jwt.claim.sub','4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4',true);perform set_config('request.jwt.claims','{"sub":"4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4","role":"authenticated"}',true);
 if (select count(*) from storage.objects where bucket_id='eoh-stage-commerce-synthetic')<>0 then raise exception 'direct storage exposed after refund';end if;
 if exists(select 1 from storage.objects where bucket_id='eoh-stage-commerce-synthetic' and name=path) then raise exception 'refunded file still readable';end if;
end $$;
reset role;
set local role anon;
do $$ begin if (select count(*) from storage.objects where bucket_id='eoh-stage-commerce-synthetic')<>0 then raise exception 'anonymous file exposure';end if;end $$;
reset role;
select 'proxy-only storage: direct SQL-role visibility remains 0 before / purchased / other buyer / refunded / anonymous; Edge JWT acceptance is separate' as result;
rollback;
