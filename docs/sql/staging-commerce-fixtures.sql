-- One-time fixture setup for the approved new schema. Never rerun over existing fixtures.
do $$ begin
 if (select count(*) from auth.users where (id='4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4'::uuid and email='eoh-stage-creator@example.invalid') or (id='22077804-1872-4a56-9b68-1361a31e4a29'::uuid and email='eoh-stage-editor@example.invalid'))<>2 then raise exception 'approved synthetic identities missing';end if;
 if exists(select 1 from eoh_stage_commerce_private.members) or exists(select 1 from eoh_stage_commerce_private.products) then raise exception 'commerce fixtures already present';end if;
end $$;
insert into eoh_stage_commerce_private.members(user_id,active,can_buy,can_review) values ('4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4',true,true,false),('22077804-1872-4a56-9b68-1361a31e4a29',true,true,true);
insert into eoh_stage_commerce_private.wallets(user_id,balance_ec) select user_id,100000 from eoh_stage_commerce_private.members;
insert into eoh_stage_commerce_private.ledger(user_id,operation,delta_ec) select user_id,'seed',100000 from eoh_stage_commerce_private.members;
insert into eoh_stage_commerce_private.products(seller_id,title,kind,channel,published) values ('4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4','Echoes Collection — SYNTHETIC physical fixture','physical','collection',true);
insert into eoh_stage_commerce_private.products(seller_id,title,kind,channel,published,object_path,file_sha256,file_bytes)
select '4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4','Academy — SYNTHETIC text fixture','digital','academy',true,'fixtures/academy.txt',encode(sha256(convert_to(E'ECHOES SYNTHETIC COMMERCE ACADEMY\nNo real content.\n','UTF8')),'hex'),octet_length(convert_to(E'ECHOES SYNTHETIC COMMERCE ACADEMY\nNo real content.\n','UTF8'));
insert into eoh_stage_commerce_private.products(seller_id,title,kind,channel,published,object_path,file_sha256,file_bytes)
select '4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4','Media — SYNTHETIC text fixture','digital','media',true,'fixtures/media.txt',encode(sha256(convert_to(E'ECHOES SYNTHETIC COMMERCE MEDIA\nNo real content.\n','UTF8')),'hex'),octet_length(convert_to(E'ECHOES SYNTHETIC COMMERCE MEDIA\nNo real content.\n','UTF8'));
insert into eoh_stage_commerce_private.variants(product_id,label,price_ec,stock)
select id,case when kind='physical' then 'M / navy' else 'Synthetic TXT' end,case channel when 'collection' then 1990 when 'academy' then 701 else 309 end,case kind when 'physical' then 1 else 100 end from eoh_stage_commerce_private.products;
-- file_ready remains false until actual private objects are uploaded, downloaded
-- and their exact size/SHA-256 match. Do not enable it from a source flag alone.
