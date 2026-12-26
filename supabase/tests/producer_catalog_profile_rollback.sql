begin;
-- All temporary role, record and catalogue changes are rolled back; no credentials or external file operations.
select set_config('eoh.producer.author',(select user_id::text from public.eoh_stage_creator_editors where synthetic_only and can_submit order by exists(select 1 from public.eoh_stage_creator_files f where f.creator_id=user_id and f.state='uploaded') desc,user_id limit 1),true);
select set_config('eoh.producer.reviewer',(select user_id::text from public.eoh_stage_creator_editors where synthetic_only and active and user_id::text<>current_setting('eoh.producer.author') order by user_id limit 1),true);
select set_config('eoh.producer.other',(select actor::text from eoh_stage_shared_private.roles where synthetic_only and actor::text not in(current_setting('eoh.producer.author'),current_setting('eoh.producer.reviewer')) order by actor limit 1),true);
insert into eoh_stage_section_private.scopes(actor,family,section,role) values
(current_setting('eoh.producer.author')::uuid,'editor','creator','author'),
(current_setting('eoh.producer.reviewer')::uuid,'editor','creator','reviewer'),
(current_setting('eoh.producer.reviewer')::uuid,'commerce','collection','manager'),
(current_setting('eoh.producer.other')::uuid,'editor','creator','author'),
(current_setting('eoh.producer.other')::uuid,'commerce','market','manager')
on conflict(actor,family) do update set section=excluded.section,role=excluded.role;
select set_config('eoh.producer.buyer',(select user_id::text from eoh_stage_commerce_private.members where active and test_only and can_buy order by user_id limit 1),true);
select set_config('eoh.producer.products',(select count(*)::text from eoh_stage_commerce_private.products),true);
select set_config('eoh.producer.variants',(select count(*)::text from eoh_stage_commerce_private.variants),true);
select set_config('eoh.producer.money',md5(concat_ws('|',(select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text)::text,'[]') from eoh_stage_commerce_private.wallets q),(select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text)::text,'[]') from eoh_stage_commerce_private.ledger q),(select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text)::text,'[]') from eoh_stage_commerce_private.orders q),(select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text)::text,'[]') from eoh_stage_commerce_private.order_lines q))),true);
set local role anon;
do $$ begin
 begin perform public.eoh_stage_producer_snapshot(); raise exception 'anonymous snapshot allowed';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_producer_storefront(gen_random_uuid()); raise exception 'anonymous storefront allowed';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role authenticated;
do $$
declare a text:=current_setting('eoh.producer.author'); b text:=current_setting('eoh.producer.reviewer'); c text:=current_setting('eoh.producer.other');
 buyer text:=current_setting('eoh.producer.buyer'); master uuid; prof uuid:=gen_random_uuid(); product uuid:=gen_random_uuid(); digital uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); out jsonb; s jsonb;
 png text:='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/aYoAAAAASUVORK5CYII=';
 profile_data jsonb; product_data jsonb; digital_data jsonb; v integer; p jsonb;
begin
 perform set_config('request.jwt.claims',jsonb_build_object('sub',gen_random_uuid(),'role','authenticated','user_metadata',jsonb_build_object('role','admin'))::text,true);perform set_config('request.jwt.claim.sub',(current_setting('request.jwt.claims')::jsonb->>'sub'),true);
 begin perform public.eoh_stage_producer_snapshot();raise exception 'unassigned access';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',a,true);
 assert (public.eoh_stage_producer_snapshot()->>'author')::boolean;
 begin perform count(*) from eoh_stage_producer_private.records;raise exception 'direct table access';exception when insufficient_privilege then null;end;
 profile_data:=jsonb_build_object('title','Synthetic storefront','description','Synthetic producer story','language','en','country','TR','gallery',jsonb_build_array(png),'rights',true);
 product_data:=jsonb_build_object('title','Synthetic Collection product','description','Synthetic physical only','language','en','gallery',jsonb_build_array(png),'rights',true,'variants',jsonb_build_array(jsonb_build_object('label','Blue / M','price_ec',100,'stock',3),jsonb_build_object('label','Blue / L','price_ec',120,'stock',2)),'master',null);
 digital_data:=jsonb_set(product_data,'{title}','"Synthetic Market product"');
 out:=public.eoh_stage_producer_change('create',prof,null,req,jsonb_build_object('section','profile','data',profile_data,'synthetic_confirmation','SYNTHETIC ONLY'));
 assert out->>'state'='draft' and out->>'version'='1';
 assert out=public.eoh_stage_producer_change('create',prof,null,req,jsonb_build_object('section','profile','data',profile_data,'synthetic_confirmation','SYNTHETIC ONLY'));
 begin perform public.eoh_stage_producer_change('create',prof,null,req,jsonb_build_object('section','profile','data',profile_data||'{"title":"different"}','synthetic_confirmation','SYNTHETIC ONLY'));raise exception 'altered replay';exception when invalid_parameter_value then null;end;
 begin perform public.eoh_stage_producer_change('save',prof,1,gen_random_uuid(),jsonb_build_object('data',profile_data||'{"gallery":["not png"]}'));raise exception 'invalid image';exception when invalid_parameter_value then null;end;
 begin perform public.eoh_stage_producer_change('save',prof,1,gen_random_uuid(),jsonb_build_object('data',profile_data||'{"owner":"other"}'));raise exception 'unexpected field';exception when invalid_parameter_value then null;end;
 assert public.eoh_stage_producer_change('submit',prof,1,gen_random_uuid(),'{}')->>'state'='submitted';
 begin perform public.eoh_stage_producer_change('approve',prof,2,gen_random_uuid(),'{}');raise exception 'self approval';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',b,true);
 assert public.eoh_stage_producer_detail(prof)->>'state'='submitted';
 assert public.eoh_stage_producer_change('return',prof,2,gen_random_uuid(),'{"note":"Synthetic revision requested"}')->>'state'='returned';
 begin perform public.eoh_stage_producer_detail(prof);raise exception 'returned draft leaked';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',a,true);
 assert public.eoh_stage_producer_change('save',prof,3,gen_random_uuid(),jsonb_build_object('data',profile_data))->>'version'='4';
 assert public.eoh_stage_producer_change('submit',prof,4,gen_random_uuid(),'{}')->>'version'='5';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',b,true);
 assert public.eoh_stage_producer_change('approve',prof,5,gen_random_uuid(),'{}')->>'state'='approved';
 assert public.eoh_stage_producer_history(prof,6)->'data'=profile_data;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',a,true);
 assert (public.eoh_stage_producer_snapshot()->>'profile_ready')::boolean;
 assert public.eoh_stage_producer_change('create',product,null,gen_random_uuid(),jsonb_build_object('section','collection','data',product_data,'synthetic_confirmation','SYNTHETIC ONLY'))->>'state'='draft';
 begin perform public.eoh_stage_producer_change('save',product,0,gen_random_uuid(),jsonb_build_object('data',product_data));raise exception 'stale accepted';exception when serialization_failure then null;end;
 assert public.eoh_stage_producer_change('submit',product,1,gen_random_uuid(),'{}')->>'state'='submitted';
 assert public.eoh_stage_producer_change('create',digital,null,gen_random_uuid(),jsonb_build_object('section','market','data',digital_data,'synthetic_confirmation','SYNTHETIC ONLY'))->>'state'='draft';
 begin perform public.eoh_stage_producer_change('submit',digital,1,gen_random_uuid(),'{}');raise exception 'missing master accepted';exception when invalid_parameter_value then null;end;
 begin perform public.eoh_stage_producer_change('save',digital,1,gen_random_uuid(),jsonb_build_object('data',digital_data||jsonb_build_object('master',gen_random_uuid())));raise exception 'foreign master accepted';exception when insufficient_privilege then null;end;
 select (value->>'id')::uuid into master from jsonb_array_elements(public.eoh_stage_producer_snapshot()->'files') limit 1;
 assert master is not null;
 digital_data:=digital_data||jsonb_build_object('master',master);
 assert public.eoh_stage_producer_change('save',digital,1,gen_random_uuid(),jsonb_build_object('data',digital_data))->>'version'='2';
 assert public.eoh_stage_producer_change('submit',digital,2,gen_random_uuid(),'{}')->>'state'='submitted';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',c,true);
 begin perform public.eoh_stage_producer_detail(product);raise exception 'cross-section read';exception when insufficient_privilege then null;end;
 begin perform public.eoh_stage_producer_change('approve',product,2,gen_random_uuid(),'{}');raise exception 'cross-section approval';exception when insufficient_privilege then null;end;
 assert public.eoh_stage_producer_change('approve',digital,3,gen_random_uuid(),'{}')->>'state'='approved';
 begin perform public.eoh_stage_producer_change('place',digital,4,gen_random_uuid(),'{}');raise exception 'digital delivery gate bypassed';exception when invalid_parameter_value then null;end;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',b,true);
 assert public.eoh_stage_producer_change('approve',product,2,gen_random_uuid(),'{}')->>'state'='approved';
 req:=gen_random_uuid();out:=public.eoh_stage_producer_change('place',product,3,req,'{}');assert out->>'state'='placed';assert out=public.eoh_stage_producer_change('place',product,3,req,'{}');
 s:=public.eoh_stage_section_catalog_snapshot();select value into p from jsonb_array_elements(s->'products') where value->>'id'=product::text;assert p->>'published'='false';
 assert public.eoh_stage_section_catalog_change(product,gen_random_uuid(),0,true)->>'published'='true';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',buyer,true);
 p:=public.eoh_stage_producer_storefront(product);assert p->>'producer'='Synthetic storefront' and p->'gallery'=product_data->'gallery' and not(p?'master');
 assert public.eoh_stage_producer_storefront(digital) is null;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',b,true);
 assert public.eoh_stage_section_catalog_change(product,gen_random_uuid(),1,false)->>'published'='false';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',buyer,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',buyer,true);
 assert public.eoh_stage_producer_storefront(product) is null;
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',b,true);
 assert public.eoh_stage_section_catalog_change(product,gen_random_uuid(),2,true)->>'published'='true';
 perform set_config('eoh.producer.testproduct',product::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',a,true);
 assert public.eoh_stage_producer_change('revise',product,4,gen_random_uuid(),'{}')->>'state'='draft';
 begin perform public.eoh_stage_producer_change('save',product,5,gen_random_uuid(),jsonb_build_object('data',jsonb_set(product_data,'{variants,0,stock}','999')));raise exception 'stock overwritten';exception when invalid_parameter_value then null;end;
 product_data:=product_data||'{"description":"Revised synthetic description"}';
 assert public.eoh_stage_producer_change('save',product,5,gen_random_uuid(),jsonb_build_object('data',product_data))->>'version'='6';
 assert public.eoh_stage_producer_change('submit',product,6,gen_random_uuid(),'{}')->>'version'='7';
 perform set_config('request.jwt.claims',jsonb_build_object('sub',b,'role','authenticated')::text,true);perform set_config('request.jwt.claim.sub',b,true);
 assert public.eoh_stage_producer_change('approve',product,7,gen_random_uuid(),'{}')->>'state'='placed';
 assert public.eoh_stage_producer_history(product,3)->'data'->>'description'='Synthetic physical only';
 assert public.eoh_stage_producer_history(product,8)->'data'->>'description'='Revised synthetic description';
end $$;
reset role;
do $$ declare p uuid:=current_setting('eoh.producer.testproduct')::uuid;begin
 assert (select count(*) from eoh_stage_commerce_private.products)=current_setting('eoh.producer.products')::integer+1;
 assert (select count(*) from eoh_stage_commerce_private.variants)=current_setting('eoh.producer.variants')::integer+2;
 assert (select sum(stock) from eoh_stage_commerce_private.variants where product_id=p)=5;
 assert current_setting('eoh.producer.money')=md5(concat_ws('|',(select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text)::text,'[]') from eoh_stage_commerce_private.wallets q),(select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text)::text,'[]') from eoh_stage_commerce_private.ledger q),(select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text)::text,'[]') from eoh_stage_commerce_private.orders q),(select coalesce(jsonb_agg(to_jsonb(q) order by to_jsonb(q)::text)::text,'[]') from eoh_stage_commerce_private.order_lines q)));
end $$;
rollback;
select 'PRODUCER_CATALOG_PROFILE_ROLLBACK_ACCEPTANCE_OK' result,(select count(*) from eoh_stage_producer_private.records) records,(select count(*) from eoh_stage_producer_private.events) events,(select count(*) from eoh_stage_commerce_private.products) products,(select count(*) from eoh_stage_commerce_private.variants) variants;
