-- Staging migration 20261226151140. Never apply to production without separately approved plan and backup.
BEGIN;
DO $pre$ BEGIN
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='ec_wallet' AND p.proname='reject_ledger_mutation' AND md5(pg_get_functiondef(p.oid))='05d6a5a87d2fb798f82fb2f1cae0fa4d') THEN RAISE EXCEPTION 'pre-migration definition mismatch: reject_ledger_mutation'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_staging_cancel_order' AND md5(pg_get_functiondef(p.oid))='78693de16f05ca2d14bfc77674fb3eb7') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_staging_cancel_order'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_staging_catalogue' AND md5(pg_get_functiondef(p.oid))='63b0a3cac52c67dbd2d04f2d0888bec8') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_staging_catalogue'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_staging_checkout' AND md5(pg_get_functiondef(p.oid))='505c6a2d05d3a65d7487921a812504b2') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_staging_checkout'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_staging_my_orders' AND md5(pg_get_functiondef(p.oid))='66d6bdc3cb85e45db93e717c117605c6') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_staging_my_orders'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_wallet_transactions' AND md5(pg_get_functiondef(p.oid))='e8cb641015df0111237a2c6f72a9dfa5') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_wallet_transactions'; END IF;
END $pre$;
ALTER FUNCTION ec_wallet.reject_ledger_mutation() SET search_path TO '';
ALTER FUNCTION public.ec_staging_cancel_order(uuid) SET SCHEMA ec_wallet;
CREATE OR REPLACE FUNCTION public.ec_staging_cancel_order(p_order_id uuid)
 RETURNS TABLE(order_id uuid, status text, refund_ec bigint)

 LANGUAGE sql
 SECURITY INVOKER
 SET search_path TO ''
AS $wrapper$
 SELECT * FROM ec_wallet.ec_staging_cancel_order($1)
$wrapper$;
REVOKE ALL ON FUNCTION public.ec_staging_cancel_order(uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ec_staging_cancel_order(uuid) TO authenticated, service_role;
ALTER FUNCTION public.ec_staging_catalogue() SET SCHEMA ec_wallet;
CREATE OR REPLACE FUNCTION public.ec_staging_catalogue()
 RETURNS TABLE(product_id uuid, title text, price_ec bigint, stock integer)

 LANGUAGE sql
 STABLE SECURITY INVOKER
 SET search_path TO ''
AS $wrapper$
 SELECT * FROM ec_wallet.ec_staging_catalogue()
$wrapper$;
REVOKE ALL ON FUNCTION public.ec_staging_catalogue() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ec_staging_catalogue() TO authenticated, service_role;
ALTER FUNCTION public.ec_staging_checkout(uuid,integer,uuid) SET SCHEMA ec_wallet;
CREATE OR REPLACE FUNCTION public.ec_staging_checkout(p_product_id uuid, p_quantity integer, p_idempotency_key uuid)
 RETURNS TABLE(order_id uuid, total_ec bigint)

 LANGUAGE sql
 SECURITY INVOKER
 SET search_path TO ''
AS $wrapper$
 SELECT * FROM ec_wallet.ec_staging_checkout($1,$2,$3)
$wrapper$;
REVOKE ALL ON FUNCTION public.ec_staging_checkout(uuid,integer,uuid) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ec_staging_checkout(uuid,integer,uuid) TO authenticated, service_role;
ALTER FUNCTION public.ec_staging_my_orders() SET SCHEMA ec_wallet;
CREATE OR REPLACE FUNCTION public.ec_staging_my_orders()
 RETURNS TABLE(order_id uuid, title text, quantity integer, total_ec bigint, status text, created_at timestamp with time zone)

 LANGUAGE sql
 STABLE SECURITY INVOKER
 SET search_path TO ''
AS $wrapper$
 SELECT * FROM ec_wallet.ec_staging_my_orders()
$wrapper$;
REVOKE ALL ON FUNCTION public.ec_staging_my_orders() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ec_staging_my_orders() TO authenticated, service_role;
ALTER FUNCTION public.ec_wallet_transactions(integer) SET SCHEMA ec_wallet;
CREATE OR REPLACE FUNCTION public.ec_wallet_transactions(p_limit integer DEFAULT 20)
 RETURNS TABLE(entry_id uuid, delta_ec bigint, operation text, recorded_at timestamp with time zone)

 LANGUAGE sql
 STABLE SECURITY INVOKER
 SET search_path TO ''
AS $wrapper$
 SELECT * FROM ec_wallet.ec_wallet_transactions($1)
$wrapper$;
REVOKE ALL ON FUNCTION public.ec_wallet_transactions(integer) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.ec_wallet_transactions(integer) TO authenticated, service_role;
DO $guard$ DECLARE n integer; BEGIN
 SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace s ON s.oid=p.pronamespace WHERE s.nspname='public' AND p.proname IN ('ec_staging_cancel_order','ec_staging_catalogue','ec_staging_checkout','ec_staging_my_orders','ec_wallet_transactions') AND NOT p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND has_function_privilege('service_role',p.oid,'EXECUTE');
 IF n<>5 THEN RAISE EXCEPTION 'wrapper ACL or invoker mismatch'; END IF;
 SELECT count(*) INTO n FROM pg_proc p JOIN pg_namespace s ON s.oid=p.pronamespace WHERE s.nspname='ec_wallet' AND p.proname IN ('ec_staging_cancel_order','ec_staging_catalogue','ec_staging_checkout','ec_staging_my_orders','ec_wallet_transactions') AND p.prosecdef AND has_function_privilege('authenticated',p.oid,'EXECUTE') AND NOT has_function_privilege('anon',p.oid,'EXECUTE') AND has_function_privilege('service_role',p.oid,'EXECUTE') AND 'search_path=""'=ANY(p.proconfig);
 IF n<>5 OR NOT EXISTS(SELECT 1 FROM pg_proc p WHERE p.oid='ec_wallet.reject_ledger_mutation()'::regprocedure AND 'search_path=""'=ANY(p.proconfig)) THEN RAISE EXCEPTION 'private implementation mismatch'; END IF;
END $guard$;
COMMIT;
