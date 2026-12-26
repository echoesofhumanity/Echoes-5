-- Isolated staging only. Test uses two existing synthetic Auth actors without wallets; all temporary business rows and simulated JWT claims roll back. No authentication account is created or real money used.
BEGIN;
DO $guard$ DECLARE n integer; BEGIN
 SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace s ON s.oid=p.pronamespace WHERE s.nspname='public' AND p.proname IN ('ec_staging_cancel_order','ec_staging_catalogue','ec_staging_checkout','ec_staging_my_orders','ec_wallet_transactions') AND NOT p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND has_function_privilege('service_role',p.oid,'EXECUTE');
 IF n<>5 THEN RAISE EXCEPTION 'wrapper ACL or invoker mismatch'; END IF;
 SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace s ON s.oid=p.pronamespace WHERE s.nspname='ec_wallet' AND p.proname IN ('ec_staging_cancel_order','ec_staging_catalogue','ec_staging_checkout','ec_staging_my_orders','ec_wallet_transactions') AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND has_function_privilege('service_role',p.oid,'EXECUTE') AND 'search_path=""'=ANY(p.proconfig);
 IF n<>5 OR NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid='ec_wallet.reject_ledger_mutation()'::regprocedure AND 'search_path=""'=ANY(p.proconfig)) THEN RAISE EXCEPTION 'private implementation mismatch'; END IF;
END $guard$;
DO $test$
DECLARE buyer uuid; outsider uuid; w uuid:=gen_random_uuid(); w2 uuid:=gen_random_uuid(); seller uuid:=gen_random_uuid(); prod uuid:=gen_random_uuid(); req uuid:=gen_random_uuid(); ord uuid; total bigint; result bigint; ledger_id uuid; nm text:='Synthetic acceptance 42 '||gen_random_uuid()::text;
BEGIN
 SELECT u.id INTO buyer FROM auth.users u WHERE u.deleted_at IS NULL AND u.is_anonymous IS NOT TRUE AND NOT EXISTS (SELECT 1 FROM ec_wallet.wallets x WHERE x.owner_id=u.id) ORDER BY u.id LIMIT 1;
 SELECT u.id INTO outsider FROM auth.users u WHERE u.deleted_at IS NULL AND u.is_anonymous IS NOT TRUE AND u.id<>buyer AND NOT EXISTS (SELECT 1 FROM ec_wallet.wallets x WHERE x.owner_id=u.id) ORDER BY u.id LIMIT 1;
 IF buyer IS NULL OR outsider IS NULL THEN RAISE EXCEPTION 'Two existing staging actors without wallet required'; END IF;
 INSERT INTO ec_wallet.wallets(wallet_id,owner_id) VALUES(w,buyer),(w2,outsider);
 INSERT INTO ec_wallet.ledger(wallet_id,delta_ec,operation,reference_id,idempotency_key) VALUES(w,500,'topup_settled',gen_random_uuid(),gen_random_uuid()) RETURNING entry_id INTO ledger_id;
 INSERT INTO ec_wallet.staging_sellers(seller_id,display_name,verification_status) VALUES(seller,nm,'verified');
 INSERT INTO ec_wallet.staging_products(product_id,title,price_ec,stock,seller_id,publication_status) VALUES(prod,nm,125,2,seller,'published');
 -- The immutable ledger trigger must continue refusing both UPDATE and DELETE.
 BEGIN UPDATE ec_wallet.ledger SET delta_ec=501 WHERE entry_id=ledger_id; RAISE EXCEPTION 'update accepted'; EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM <> 'Posted EC ledger entries are immutable' THEN RAISE; END IF; END;
 BEGIN DELETE FROM ec_wallet.ledger WHERE entry_id=ledger_id; RAISE EXCEPTION 'delete accepted'; EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM <> 'Posted EC ledger entries are immutable' THEN RAISE; END IF; END;
 PERFORM set_config('request.jwt.claim.sub',buyer::text,true);
 EXECUTE 'set local role anon';
 IF has_function_privilege('anon','public.ec_staging_catalogue()','execute') OR has_function_privilege('anon','public.ec_staging_checkout(uuid,integer,uuid)','execute') OR has_function_privilege('anon','public.ec_staging_my_orders()','execute') OR has_function_privilege('anon','public.ec_staging_cancel_order(uuid)','execute') OR has_function_privilege('anon','public.ec_wallet_transactions(integer)','execute') THEN RAISE EXCEPTION 'anon RPC grant'; END IF;
 BEGIN PERFORM public.ec_staging_catalogue(); RAISE EXCEPTION 'anon catalogue accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 BEGIN PERFORM public.ec_staging_checkout(prod,1,req); RAISE EXCEPTION 'anon checkout accepted'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 EXECUTE 'reset role';
 EXECUTE 'set local role authenticated';
 BEGIN PERFORM 1 FROM ec_wallet.ledger; RAISE EXCEPTION 'direct ledger access'; EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 IF NOT EXISTS(SELECT 1 FROM public.ec_staging_catalogue() p WHERE p.product_id=prod AND p.price_ec=125 AND p.stock=2) THEN RAISE EXCEPTION 'catalogue fixture missing'; END IF;
 SELECT o.order_id,o.total_ec INTO ord,total FROM public.ec_staging_checkout(prod,1,req) o;
 IF ord IS NULL OR total<>125 THEN RAISE EXCEPTION 'checkout failed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ec_staging_my_orders() o WHERE o.order_id=ord AND o.status='created') THEN RAISE EXCEPTION 'owner orders failed'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.ec_wallet_transactions(20) l WHERE l.delta_ec=-125 AND l.operation='checkout_debit') THEN RAISE EXCEPTION 'debit history failed'; END IF;
 IF (SELECT o.order_id FROM public.ec_staging_checkout(prod,1,req) o) IS DISTINCT FROM ord THEN RAISE EXCEPTION 'checkout idempotency failed'; END IF;
 BEGIN PERFORM public.ec_staging_checkout(prod,2,req); RAISE EXCEPTION 'altered retry accepted'; EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Idempotency key reused for different cart' THEN RAISE; END IF; END;
 PERFORM set_config('request.jwt.claim.sub',outsider::text,true);
 IF EXISTS(SELECT 1 FROM public.ec_staging_my_orders() o WHERE o.order_id=ord) OR EXISTS(SELECT 1 FROM public.ec_wallet_transactions(20)) THEN RAISE EXCEPTION 'cross-account visibility'; END IF;
 BEGIN PERFORM public.ec_staging_cancel_order(ord); RAISE EXCEPTION 'foreign cancel accepted'; EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Order unavailable' THEN RAISE; END IF; END;
 BEGIN PERFORM public.ec_staging_checkout(prod,1,gen_random_uuid()); RAISE EXCEPTION 'insufficient balance accepted'; EXCEPTION WHEN SQLSTATE 'P0001' THEN IF SQLERRM<>'Insufficient EC balance' THEN RAISE; END IF; END;
 PERFORM set_config('request.jwt.claim.sub',buyer::text,true);
 SELECT o.refund_ec INTO result FROM public.ec_staging_cancel_order(ord) o;
 IF result<>125 OR (SELECT o.refund_ec FROM public.ec_staging_cancel_order(ord) o)<>125 THEN RAISE EXCEPTION 'cancellation retry failed'; END IF;
 EXECUTE 'reset role';
 IF (SELECT sum(delta_ec) FROM ec_wallet.ledger WHERE wallet_id=w)<>500 OR (SELECT count(*) FROM ec_wallet.ledger WHERE wallet_id=w)<>3 OR (SELECT stock FROM ec_wallet.staging_products WHERE product_id=prod)<>2 OR NOT EXISTS(SELECT 1 FROM ec_wallet.staging_orders o WHERE o.order_id=ord AND o.status='cancelled') OR NOT EXISTS(SELECT 1 FROM ec_wallet.staging_seller_payables p WHERE p.order_id=ord AND p.state='void') THEN RAISE EXCEPTION 'transaction invariants failed'; END IF;
END $test$;
SELECT 'LEGACY_WALLET_OWNER_ISOLATION_AND_LEDGER_ROLLBACK_OK' AS result;
ROLLBACK;
