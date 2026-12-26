-- EMERGENCY REVERSAL ONLY: restoring the older public SECURITY DEFINER boundary reintroduces six advisory warnings. A separate DROP/DDL approval and dependency review must be obtained before running. No destructive commands were run in the attempted stand-alone rollback rehearsal (approval declined). Transactional rollback of the initial trial WAS verified.
BEGIN;
DROP FUNCTION public.ec_staging_cancel_order(uuid);
ALTER FUNCTION ec_wallet.ec_staging_cancel_order(uuid) SET SCHEMA public;
DROP FUNCTION public.ec_staging_catalogue();
ALTER FUNCTION ec_wallet.ec_staging_catalogue() SET SCHEMA public;
DROP FUNCTION public.ec_staging_checkout(uuid,integer,uuid);
ALTER FUNCTION ec_wallet.ec_staging_checkout(uuid,integer,uuid) SET SCHEMA public;
DROP FUNCTION public.ec_staging_my_orders();
ALTER FUNCTION ec_wallet.ec_staging_my_orders() SET SCHEMA public;
DROP FUNCTION public.ec_wallet_transactions(integer);
ALTER FUNCTION ec_wallet.ec_wallet_transactions(integer) SET SCHEMA public;
ALTER FUNCTION ec_wallet.reject_ledger_mutation() RESET search_path;
DO $pre$ BEGIN
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='ec_wallet' AND p.proname='reject_ledger_mutation' AND md5(pg_get_functiondef(p.oid))='05d6a5a87d2fb798f82fb2f1cae0fa4d') THEN RAISE EXCEPTION 'pre-migration definition mismatch: reject_ledger_mutation'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_staging_cancel_order' AND md5(pg_get_functiondef(p.oid))='78693de16f05ca2d14bfc77674fb3eb7') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_staging_cancel_order'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_staging_catalogue' AND md5(pg_get_functiondef(p.oid))='63b0a3cac52c67dbd2d04f2d0888bec8') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_staging_catalogue'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_staging_checkout' AND md5(pg_get_functiondef(p.oid))='505c6a2d05d3a65d7487921a812504b2') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_staging_checkout'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_staging_my_orders' AND md5(pg_get_functiondef(p.oid))='66d6bdc3cb85e45db93e717c117605c6') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_staging_my_orders'; END IF;
IF NOT EXISTS(SELECT 1 FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND p.proname='ec_wallet_transactions' AND md5(pg_get_functiondef(p.oid))='e8cb641015df0111237a2c6f72a9dfa5') THEN RAISE EXCEPTION 'pre-migration definition mismatch: ec_wallet_transactions'; END IF;
END $pre$;
COMMIT;
