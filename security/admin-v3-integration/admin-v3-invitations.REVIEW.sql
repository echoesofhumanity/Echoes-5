-- REVIEW: apply only after the separate production go/no-go. New private contract, OFF by default.
-- No passwords, invitation tokens or session tokens are stored here.
BEGIN;
CREATE SCHEMA eoh_admin_v3_invites_private;
REVOKE ALL ON SCHEMA eoh_admin_v3_invites_private FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA eoh_admin_v3_invites_private TO authenticated, service_role;
CREATE TABLE eoh_admin_v3_invites_private.release_control (
 singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), enabled boolean NOT NULL DEFAULT false
);
INSERT INTO eoh_admin_v3_invites_private.release_control(singleton,enabled) VALUES(true,false);
CREATE TABLE eoh_admin_v3_invites_private.invitations (
 id uuid PRIMARY KEY, email text NOT NULL UNIQUE CHECK(email=lower(btrim(email)) AND length(email) BETWEEN 3 AND 254),
 issuer uuid NOT NULL, target uuid UNIQUE,
 state text NOT NULL CHECK(state IN ('reserved','issued','review','complete')),
 request_id uuid NOT NULL UNIQUE, attempts integer NOT NULL CHECK(attempts BETWEEN 1 AND 5),
 created_at timestamptz NOT NULL DEFAULT clock_timestamp(), last_attempt timestamptz NOT NULL DEFAULT clock_timestamp(),
 issued_at timestamptz, completed_at timestamptz,
 CHECK(state NOT IN ('issued','complete') OR (target IS NOT NULL AND issued_at IS NOT NULL)),
 CHECK((state='complete')=(completed_at IS NOT NULL))
);
ALTER TABLE eoh_admin_v3_invites_private.release_control ENABLE ROW LEVEL SECURITY;
ALTER TABLE eoh_admin_v3_invites_private.invitations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON ALL TABLES IN SCHEMA eoh_admin_v3_invites_private FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION eoh_admin_v3_invites_private.enabled() RETURNS boolean
 LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT coalesce((SELECT enabled FROM eoh_admin_v3_invites_private.release_control WHERE singleton),false)
$$;
CREATE FUNCTION eoh_admin_v3_invites_private.admin_actor() RETURNS uuid
 LANGUAGE plpgsql STABLE SET search_path='' AS $$
DECLARE a uuid:=eoh_admin_v3_auth_private.session_actor(true);
BEGIN
 IF a IS NULL OR NOT eoh_admin_v3_appointments_private.super_admin(a) OR NOT eoh_admin_v3_invites_private.enabled()
 THEN RAISE EXCEPTION 'Verified Super Admin and invitation release required' USING ERRCODE='42501'; END IF;
 RETURN a;
END $$;
-- Recipient authorization is intentionally NOT an administrator authorization.
-- An invitation does not need pre-existing department eligibility.
CREATE FUNCTION eoh_admin_v3_invites_private.recipient_actor() RETURNS uuid
 LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT s.user_id FROM auth.sessions s JOIN auth.users u ON u.id=s.user_id
 WHERE (SELECT auth.jwt()->>'role')='authenticated'
 AND (SELECT auth.jwt()->>'is_anonymous') IS DISTINCT FROM 'true'
 AND s.user_id=(SELECT auth.uid())
 AND s.id=CASE WHEN (SELECT auth.jwt()->>'session_id') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' THEN (SELECT auth.jwt()->>'session_id')::uuid END
 AND (s.not_after IS NULL OR s.not_after>now())
 AND u.deleted_at IS NULL AND u.email_confirmed_at IS NOT NULL AND u.invited_at IS NOT NULL
 AND NOT coalesce(u.is_anonymous,false) AND (u.banned_until IS NULL OR u.banned_until<=now())
$$;
CREATE FUNCTION eoh_admin_v3_invites_private.admin_state() RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=eoh_admin_v3_invites_private.admin_actor();
BEGIN
 RETURN jsonb_build_object('contract',1,'actor',a,'enabled',true,'invitations',(
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',x.id,'email',x.email,'state',x.state,'created_at',x.created_at,
 'issued_at',x.issued_at,'completed_at',x.completed_at,'attempts',x.attempts,'resend_allowed',
 x.state IN ('issued','review','reserved') AND x.attempts<5 AND x.last_attempt<now()-interval '5 minutes'
 AND ((x.target IS NULL AND NOT EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=x.email))
 OR (x.target IS NOT NULL AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=x.target AND lower(u.email)=x.email AND u.email_confirmed_at IS NULL AND u.deleted_at IS NULL)))) ORDER BY x.created_at DESC),'[]'::jsonb)
 FROM (SELECT * FROM eoh_admin_v3_invites_private.invitations ORDER BY created_at DESC LIMIT 100) x));
END $$;
CREATE FUNCTION eoh_admin_v3_invites_private.reserve(p_email text,p_request uuid,p_resend uuid) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid; e text:=lower(btrim(p_email)); i eoh_admin_v3_invites_private.invitations;
BEGIN
 PERFORM pg_advisory_xact_lock(2027010201);
 a:=eoh_admin_v3_invites_private.admin_actor();
 IF p_request IS NULL OR e IS NULL OR length(e)>254 OR e !~ '^[a-z0-9.!#$%&''*+/=?^_`{|}~-]+@[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$'
 THEN RAISE EXCEPTION 'Invalid invitation address' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM eoh_admin_v3_invites_private.invitations WHERE request_id=p_request)
 THEN RAISE EXCEPTION 'Duplicate invitation operation' USING ERRCODE='22023'; END IF;
 IF (SELECT count(*) FROM eoh_admin_v3_invites_private.invitations WHERE last_attempt>now()-interval '1 hour')>=10
 THEN RAISE EXCEPTION 'Invitation rate limit' USING ERRCODE='42501'; END IF;
 IF p_resend IS NULL THEN
   IF EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=e) OR EXISTS(SELECT 1 FROM eoh_admin_v3_invites_private.invitations x WHERE x.email=e)
   THEN RAISE EXCEPTION 'Existing account or invitation; use existing account or review' USING ERRCODE='23505'; END IF;
   INSERT INTO eoh_admin_v3_invites_private.invitations(id,email,issuer,state,request_id,attempts)
    VALUES(p_request,e,a,'reserved',p_request,1) RETURNING * INTO i;
 ELSE
   SELECT * INTO i FROM eoh_admin_v3_invites_private.invitations WHERE id=p_resend AND email=e FOR UPDATE;
   IF NOT FOUND OR i.state NOT IN ('issued','review','reserved') OR i.attempts>=5 OR i.last_attempt>=now()-interval '5 minutes'
   THEN RAISE EXCEPTION 'Invitation is not eligible for resend' USING ERRCODE='42501'; END IF;
   IF (i.target IS NULL AND EXISTS(SELECT 1 FROM auth.users u WHERE lower(u.email)=e))
      OR (i.target IS NOT NULL AND NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=i.target AND lower(u.email)=e AND u.email_confirmed_at IS NULL AND u.deleted_at IS NULL))
   THEN RAISE EXCEPTION 'Invitation identity needs manual review' USING ERRCODE='42501'; END IF;
   UPDATE eoh_admin_v3_invites_private.invitations SET issuer=a,state='reserved',request_id=p_request,attempts=attempts+1,last_attempt=clock_timestamp()
   WHERE id=i.id RETURNING * INTO i;
 END IF;
 RETURN jsonb_build_object('contract',1,'id',i.id,'email',i.email,'issuer',a,'request',i.request_id,'target',i.target);
END $$;
CREATE FUNCTION eoh_admin_v3_invites_private.record_issue(p_id uuid,p_request uuid,p_issuer uuid,p_target uuid) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE i eoh_admin_v3_invites_private.invitations;
BEGIN
 PERFORM pg_advisory_xact_lock(2027010201);
 IF NOT eoh_admin_v3_invites_private.enabled() OR NOT eoh_admin_v3_appointments_private.super_admin(p_issuer) THEN RETURN false; END IF;
 SELECT * INTO i FROM eoh_admin_v3_invites_private.invitations WHERE id=p_id AND request_id=p_request AND issuer=p_issuer AND state='reserved' FOR UPDATE;
 IF NOT FOUND OR p_target IS NULL OR (i.target IS NOT NULL AND i.target<>p_target) THEN RETURN false; END IF;
 IF NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=p_target AND lower(u.email)=i.email AND u.deleted_at IS NULL
   AND u.email_confirmed_at IS NULL AND u.invited_at IS NOT NULL AND NOT coalesce(u.is_anonymous,false)
   AND (i.target IS NOT NULL OR u.created_at>=i.created_at-interval '2 seconds'))
 THEN RETURN false; END IF;
 UPDATE eoh_admin_v3_invites_private.invitations SET target=p_target,state='issued',issued_at=clock_timestamp() WHERE id=i.id;
 RETURN true;
END $$;
CREATE FUNCTION eoh_admin_v3_invites_private.record_review(p_id uuid,p_request uuid,p_issuer uuid) RETURNS boolean
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 UPDATE eoh_admin_v3_invites_private.invitations SET state='review'
 WHERE id=p_id AND request_id=p_request AND issuer=p_issuer AND state='reserved';
 RETURN FOUND;
END $$;
CREATE FUNCTION eoh_admin_v3_invites_private.recipient_state(p_id uuid) RETURNS jsonb
 LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=eoh_admin_v3_invites_private.recipient_actor(); i eoh_admin_v3_invites_private.invitations;
BEGIN
 IF a IS NULL OR NOT eoh_admin_v3_invites_private.enabled() THEN RAISE EXCEPTION 'Invitation session required' USING ERRCODE='42501'; END IF;
 SELECT * INTO i FROM eoh_admin_v3_invites_private.invitations x
 WHERE x.id=p_id AND x.target=a AND x.state IN ('issued','complete')
 AND EXISTS(SELECT 1 FROM auth.users u WHERE u.id=a AND lower(u.email)=x.email);
 IF NOT FOUND THEN RAISE EXCEPTION 'Invitation identity denied' USING ERRCODE='42501'; END IF;
 RETURN jsonb_build_object('contract',1,'actor',a,'id',i.id,'ready',i.state='issued','complete',i.state='complete');
END $$;
CREATE FUNCTION eoh_admin_v3_invites_private.complete(p_id uuid) RETURNS jsonb
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a uuid:=eoh_admin_v3_invites_private.recipient_actor(); i eoh_admin_v3_invites_private.invitations;
BEGIN
 PERFORM pg_advisory_xact_lock(2027010201);
 IF a IS NULL OR NOT eoh_admin_v3_invites_private.enabled() THEN RAISE EXCEPTION 'Invitation session required' USING ERRCODE='42501'; END IF;
 SELECT * INTO i FROM eoh_admin_v3_invites_private.invitations x WHERE x.id=p_id AND x.target=a AND x.state IN ('issued','complete') FOR UPDATE;
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=a AND lower(u.email)=i.email AND nullif(u.encrypted_password,'') IS NOT NULL)
 OR NOT EXISTS(SELECT 1 FROM auth.mfa_amr_claims m JOIN auth.sessions s ON s.id=m.session_id
 WHERE s.user_id=a AND s.id::text=(SELECT auth.jwt()->>'session_id') AND m.authentication_method='password'
 AND m.created_at>=i.issued_at)
 THEN RAISE EXCEPTION 'Invitation password or identity not confirmed' USING ERRCODE='42501'; END IF;
 IF i.state='issued' THEN UPDATE eoh_admin_v3_invites_private.invitations SET state='complete',completed_at=clock_timestamp() WHERE id=i.id; END IF;
 RETURN jsonb_build_object('contract',1,'actor',a,'id',i.id,'complete',true);
END $$;
-- The only existing rule change: block unfinished invitations in the central identity pool.
-- All existing identity conditions remain byte-for-byte semantically identical; existing accounts are never reserved.
CREATE OR REPLACE FUNCTION eoh_admin_v3_appointments_private.valid_identity(p_actor uuid) RETURNS boolean
 LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT EXISTS(SELECT 1 FROM auth.users u WHERE u.id=p_actor AND u.deleted_at IS NULL
 AND u.email_confirmed_at IS NOT NULL AND NOT coalesce(u.is_anonymous,false)
 AND (u.banned_until IS NULL OR u.banned_until<=now())
 AND NOT EXISTS(SELECT 1 FROM eoh_admin_v3_invites_private.invitations i WHERE (i.target=u.id OR i.email=lower(u.email)) AND i.state<>'complete'))
$$;
-- Legacy operational-role writes also reject unfinished invited identities.
-- Existing accounts and role removals are unaffected.
CREATE FUNCTION eoh_admin_v3_invites_private.guard_legacy_role() RETURNS trigger
 LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM auth.users u JOIN eoh_admin_v3_invites_private.invitations i
 ON (i.target=u.id OR i.email=lower(u.email))
 WHERE u.id=NEW.user_id AND i.state<>'complete')
 THEN RAISE EXCEPTION 'Invitation account setup must be completed before role assignment' USING ERRCODE='42501'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER eoh_admin_v3_invitation_role_gate BEFORE INSERT OR UPDATE OF user_id ON public.admin_user_roles
 FOR EACH ROW EXECUTE FUNCTION eoh_admin_v3_invites_private.guard_legacy_role();
-- Expose exact invoker wrappers; only the two issue/review receipts are service-role calls.
CREATE FUNCTION public.eoh_admin_v3_invite_admin_state() RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$ SELECT eoh_admin_v3_invites_private.admin_state() $$;
CREATE FUNCTION public.eoh_admin_v3_invite_reserve(p_email text,p_request uuid,p_resend uuid) RETURNS jsonb LANGUAGE sql SET search_path='' AS $$ SELECT eoh_admin_v3_invites_private.reserve(p_email,p_request,p_resend) $$;
CREATE FUNCTION public.eoh_admin_v3_invite_record_issue(p_id uuid,p_request uuid,p_issuer uuid,p_target uuid) RETURNS boolean LANGUAGE sql SET search_path='' AS $$ SELECT eoh_admin_v3_invites_private.record_issue(p_id,p_request,p_issuer,p_target) $$;
CREATE FUNCTION public.eoh_admin_v3_invite_record_review(p_id uuid,p_request uuid,p_issuer uuid) RETURNS boolean LANGUAGE sql SET search_path='' AS $$ SELECT eoh_admin_v3_invites_private.record_review(p_id,p_request,p_issuer) $$;
CREATE FUNCTION public.eoh_admin_v3_invite_recipient_state(p_id uuid) RETURNS jsonb LANGUAGE sql STABLE SET search_path='' AS $$ SELECT eoh_admin_v3_invites_private.recipient_state(p_id) $$;
CREATE FUNCTION public.eoh_admin_v3_invite_complete(p_id uuid) RETURNS jsonb LANGUAGE sql SET search_path='' AS $$ SELECT eoh_admin_v3_invites_private.complete(p_id) $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA eoh_admin_v3_invites_private FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION eoh_admin_v3_invites_private.admin_state(),eoh_admin_v3_invites_private.reserve(text,uuid,uuid),eoh_admin_v3_invites_private.recipient_state(uuid),eoh_admin_v3_invites_private.complete(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION eoh_admin_v3_invites_private.record_issue(uuid,uuid,uuid,uuid),eoh_admin_v3_invites_private.record_review(uuid,uuid,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.eoh_admin_v3_invite_admin_state(),public.eoh_admin_v3_invite_reserve(text,uuid,uuid),public.eoh_admin_v3_invite_record_issue(uuid,uuid,uuid,uuid),public.eoh_admin_v3_invite_record_review(uuid,uuid,uuid),public.eoh_admin_v3_invite_recipient_state(uuid),public.eoh_admin_v3_invite_complete(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.eoh_admin_v3_invite_admin_state(),public.eoh_admin_v3_invite_reserve(text,uuid,uuid),public.eoh_admin_v3_invite_recipient_state(uuid),public.eoh_admin_v3_invite_complete(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.eoh_admin_v3_invite_record_issue(uuid,uuid,uuid,uuid),public.eoh_admin_v3_invite_record_review(uuid,uuid,uuid) TO service_role;
COMMIT;
