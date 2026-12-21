-- Rollback-only SQL role simulation. This is NOT real JWT/Storage/browser acceptance.
begin;
-- Simulate provisioned synthetic file metadata ONLY inside this rollback transaction.
-- No Storage metadata is inserted and no real file download is claimed.
update eoh_stage_commerce_private.products set file_ready=true where kind='digital';
do $$
declare creator uuid:='4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4'; reviewer uuid:='22077804-1872-4a56-9b68-1361a31e4a29';
 cart jsonb; reserve_request uuid:=gen_random_uuid(); pay_request uuid:=gen_random_uuid(); j jsonb; repeated jsonb; oid uuid; vid uuid; lid uuid; version integer; before_count integer; denied boolean; row_line record; action text;
begin
 perform set_config('request.jwt.claim.sub',creator::text,true);
 perform set_config('request.jwt.claims',jsonb_build_object('sub',creator,'role','authenticated')::text,true);
 if (public.eoh_stage_commerce_snapshot()->>'balance_ec')::bigint<>100000 then raise exception 'baseline'; end if;
 select jsonb_agg(jsonb_build_object('variant_id',id,'quantity',1) order by id) into cart from eoh_stage_commerce_private.variants;
 j:=public.eoh_stage_commerce_checkout('reserve',reserve_request,null,0,jsonb_build_object('country','TR','cart',cart));oid:=(j->>'order_id')::uuid;
 if (j->>'total_ec')::bigint<>3000 or j->>'status'<>'reserved' then raise exception 'mixed reserve'; end if;
 repeated:=public.eoh_stage_commerce_checkout('reserve',reserve_request,null,0,jsonb_build_object('country','TR','cart',cart));if repeated<>j then raise exception 'reserve replay'; end if;
 denied:=false;begin perform public.eoh_stage_commerce_checkout('reserve',reserve_request,null,0,jsonb_build_object('country','US','cart',cart));exception when others then denied:=position('idempotency conflict' in sqlerrm)>0;end;if not denied then raise exception 'conflicting replay accepted';end if;
 -- Last physical item cannot be reserved a second time, including another buyer.
 perform set_config('request.jwt.claim.sub',reviewer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
 denied:=false;begin perform public.eoh_stage_commerce_checkout('reserve',gen_random_uuid(),null,0,jsonb_build_object('country','TR','cart',cart));exception when others then denied:=position('stock' in sqlerrm)>0;end;if not denied then raise exception 'last stock oversold';end if;
 if exists(select 1 from jsonb_array_elements(public.eoh_stage_commerce_snapshot()->'orders') x where x->>'id'=oid::text) then raise exception 'buyer isolation';end if;
 denied:=false;begin perform public.eoh_stage_commerce_checkout('pay',gen_random_uuid(),oid,1,'{}');exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'foreign pay accepted';end if;
 perform set_config('request.jwt.claim.sub',creator::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',creator,'role','authenticated')::text,true);
 j:=public.eoh_stage_commerce_checkout('pay',pay_request,oid,1,'{}');if (j->>'balance_ec')::bigint<>97000 then raise exception 'debit';end if;
 if public.eoh_stage_commerce_checkout('pay',pay_request,oid,1,'{}')<>j then raise exception 'payment replay';end if;
 if jsonb_array_length(public.eoh_stage_commerce_library()->'items')<>2 then raise exception 'library activation';end if;
 -- Stale updates must not mutate the order.
 denied:=false;begin perform public.eoh_stage_commerce_refund('request',gen_random_uuid(),oid,1,jsonb_build_object('line_id',(select id from eoh_stage_commerce_private.order_lines where order_id=oid and kind='digital' limit 1),'reason','synthetic'));exception when others then denied:=position('stale' in sqlerrm)>0;end;if not denied then raise exception 'stale accepted';end if;
 for row_line in select ol.id,p.channel from eoh_stage_commerce_private.order_lines ol join eoh_stage_commerce_private.products p on p.id=ol.product_id where ol.order_id=oid and ol.kind='digital' order by p.channel loop
  perform set_config('request.jwt.claim.sub',creator::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',creator,'role','authenticated')::text,true);
  select o.version into version from eoh_stage_commerce_private.orders o where o.id=oid;
  j:=public.eoh_stage_commerce_refund('request',gen_random_uuid(),oid,version,jsonb_build_object('line_id',row_line.id,'reason','Synthetic acceptance only'));
  denied:=false;begin perform public.eoh_stage_commerce_refund('approve',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',row_line.id));exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'self review';end if;
  perform set_config('request.jwt.claim.sub',reviewer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
  j:=public.eoh_stage_commerce_refund('approve',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',row_line.id));
  reserve_request:=gen_random_uuid();version:=(j->>'version')::integer;
  j:=public.eoh_stage_commerce_refund('settle',reserve_request,oid,version,jsonb_build_object('line_id',row_line.id,'restock',false));
  repeated:=public.eoh_stage_commerce_refund('settle',reserve_request,oid,version,jsonb_build_object('line_id',row_line.id,'restock',false));if repeated<>j then raise exception 'refund replay';end if;
  perform set_config('request.jwt.claim.sub',creator::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',creator,'role','authenticated')::text,true);
  if (public.eoh_stage_commerce_snapshot()->>'balance_ec')::bigint<>(case row_line.channel when 'academy' then 97701 else 98010 end) then raise exception 'partial refund balance';end if;
  if jsonb_array_length(public.eoh_stage_commerce_library()->'items')<>(case row_line.channel when 'academy' then 1 else 0 end) then raise exception 'independent library revoke';end if;
 end loop;
 select id into lid from eoh_stage_commerce_private.order_lines where order_id=oid and kind='physical';
 perform set_config('request.jwt.claim.sub',reviewer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
 foreach action in array array['packed','shipped','delivered'] loop
  select o.version into version from eoh_stage_commerce_private.orders o where o.id=oid;
  j:=public.eoh_stage_commerce_fulfil(action,gen_random_uuid(),oid,version,jsonb_build_object('line_id',lid));
 end loop;
 perform set_config('request.jwt.claim.sub',creator::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',creator,'role','authenticated')::text,true);
 j:=public.eoh_stage_commerce_refund('request',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',lid,'reason','Synthetic physical return'));
 perform set_config('request.jwt.claim.sub',reviewer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
 foreach action in array array['approve','receive'] loop j:=public.eoh_stage_commerce_refund(action,gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',lid));end loop;
 j:=public.eoh_stage_commerce_refund('settle',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',lid,'restock',true));
 if j->>'status'<>'refunded' then raise exception 'all partials final state';end if;
 if (select balance_ec from eoh_stage_commerce_private.wallets where user_id=creator)<>100000 then raise exception 'final balance';end if;
 if (select x.stock from eoh_stage_commerce_private.variants x join eoh_stage_commerce_private.products p on p.id=x.product_id where p.kind='physical')<>1 then raise exception 'restock';end if;
 if (select sum(total_ec) from eoh_stage_commerce_private.order_lines where order_id=oid)<>(select sum(delta_ec) from eoh_stage_commerce_private.ledger where order_id=oid and operation='refund') then raise exception 'refund reconciliation';end if;
 -- Separate whole mixed order refund before shipment.
 perform set_config('request.jwt.claim.sub',creator::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',creator,'role','authenticated')::text,true);
 j:=public.eoh_stage_commerce_checkout('reserve',gen_random_uuid(),null,0,jsonb_build_object('country','TR','cart',cart));oid:=(j->>'order_id')::uuid;
 j:=public.eoh_stage_commerce_checkout('pay',gen_random_uuid(),oid,1,'{}');
 j:=public.eoh_stage_commerce_refund('request_full',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('reason','Synthetic full refund'));
 perform set_config('request.jwt.claim.sub',reviewer::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',reviewer,'role','authenticated')::text,true);
 for row_line in select id from eoh_stage_commerce_private.order_lines where order_id=oid order by id loop
  j:=public.eoh_stage_commerce_refund('approve',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('line_id',row_line.id));
 end loop;
 j:=public.eoh_stage_commerce_refund('settle_full',gen_random_uuid(),oid,(j->>'version')::integer,jsonb_build_object('restock',true));
 if j->>'status'<>'refunded' or (select balance_ec from eoh_stage_commerce_private.wallets where user_id=creator)<>100000 then raise exception 'full refund';end if;
 -- Expiry releases held stock without a debit.
 perform set_config('request.jwt.claim.sub',creator::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',creator,'role','authenticated')::text,true);
 select jsonb_build_array(jsonb_build_object('variant_id',v.id,'quantity',1)) into cart from eoh_stage_commerce_private.variants v join eoh_stage_commerce_private.products p on p.id=v.product_id where p.kind='physical';
 j:=public.eoh_stage_commerce_checkout('reserve',gen_random_uuid(),null,0,jsonb_build_object('country','TR','cart',cart));oid:=(j->>'order_id')::uuid;
 update eoh_stage_commerce_private.orders set expires_at=clock_timestamp()-interval '1 second' where id=oid;
 j:=public.eoh_stage_commerce_checkout('expire',gen_random_uuid(),oid,1,'{}');if j->>'status'<>'expired' then raise exception 'expiry';end if;
 if (public.eoh_stage_commerce_snapshot()->>'balance_ec')::bigint<>100000 or jsonb_array_length(public.eoh_stage_commerce_library()->'items')<>0 then raise exception 'expiry wallet/library';end if;
 -- Digital purchases remain blocked when real file provisioning is not ready.
 update eoh_stage_commerce_private.products set file_ready=false where kind='digital';
 select jsonb_build_array(jsonb_build_object('variant_id',v.id,'quantity',1)) into cart from eoh_stage_commerce_private.variants v join eoh_stage_commerce_private.products p on p.id=v.product_id where p.channel='academy';
 denied:=false;begin perform public.eoh_stage_commerce_checkout('reserve',gen_random_uuid(),null,0,jsonb_build_object('country','TR','cart',cart));exception when others then denied:=position('file unavailable' in sqlerrm)>0;end;if not denied then raise exception 'missing file gate';end if;
 denied:=false;begin update eoh_stage_commerce_private.ledger set delta_ec=delta_ec+1 where operation='seed';exception when others then denied:=position('append-only' in sqlerrm)>0;end;if not denied then raise exception 'mutable ledger';end if;
 perform set_config('request.jwt.claim.sub','e1e10000-0000-4000-8000-000000000099',true);
 denied:=false;begin perform public.eoh_stage_commerce_snapshot();exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'unregistered member';end if;
 perform set_config('request.jwt.claim.sub',creator::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',creator,'role','authenticated')::text,true);
end $$;
set local role authenticated;
do $$ declare denied boolean:=false;begin
 begin perform 1 from eoh_stage_commerce_private.wallets;exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'direct wallet read accepted';end if;
 if (public.eoh_stage_commerce_snapshot()->>'balance_ec')::bigint<>100000 then raise exception 'authenticated wrapper read';end if;
end $$;
reset role;
set local role anon;
do $$ declare denied boolean:=false;begin
 begin perform public.eoh_stage_commerce_snapshot();exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'anonymous wrapper access';end if;
end $$;
reset role;
select 'rollback-only mixed reserve/pay, idempotency, isolation, digital partials, physical receipt/restock, full refund, expiry, missing-file gate, immutable ledger and role grants passed' as result;
rollback;
