-- REVIEW CANDIDATE ONLY. Do not run on Main or any production database without separate approval.
-- Use with tested frontend release; original functions and policies must still match reviewed definitions.
begin;
create schema eoh_admin_v3_auth_private;
revoke all on schema eoh_admin_v3_auth_private from public,anon,authenticated;
grant usage on schema eoh_admin_v3_auth_private to authenticated;
create function eoh_admin_v3_auth_private.session_actor(require_mfa boolean) returns uuid
language sql stable security definer set search_path='' as $gate$
 select s.user_id
 from auth.sessions s
 where (select auth.jwt()->>'role')='authenticated'
 and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
 and s.user_id=(select auth.uid())
 and s.id=case when (select auth.jwt()->>'session_id') ~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then (select auth.jwt()->>'session_id')::uuid end
 and (s.not_after is null or s.not_after>now())
 and (not require_mfa or ( (select auth.jwt()->>'aal')='aal2' and s.aal::text='aal2' and exists
 (select 1 from auth.mfa_factors f where f.id=s.factor_id and f.user_id=s.user_id and f.factor_type::text='totp' and f.status::text='verified')))
$gate$;
revoke all on function eoh_admin_v3_auth_private.session_actor(boolean) from public,anon,authenticated;
create function eoh_admin_v3_auth_private.live_totp() returns boolean
language sql stable security definer set search_path='' as $gate$
 select eoh_admin_v3_auth_private.session_actor(true) is not null
$gate$;
revoke all on function eoh_admin_v3_auth_private.live_totp() from public,anon,authenticated;
grant execute on function eoh_admin_v3_auth_private.live_totp() to authenticated;
create function eoh_admin_v3_auth_private.access_state() returns jsonb
language sql stable security definer set search_path='' as $gate$
 select jsonb_build_object('contract',1,'actor',auth.uid(),'eligible',x.eligible,'authorized',x.eligible and eoh_admin_v3_auth_private.live_totp())
 from (select exists(select 1 from public.admin_user_roles ur join public.admin_roles r on r.id=ur.role_id where ur.user_id=eoh_admin_v3_auth_private.session_actor(false)) as eligible) x
$gate$;
revoke all on function eoh_admin_v3_auth_private.access_state() from public,anon,authenticated;
grant execute on function eoh_admin_v3_auth_private.access_state() to authenticated;
create function public.eoh_admin_v3_access_state() returns jsonb
language sql stable security invoker set search_path='' as $gate$select eoh_admin_v3_auth_private.access_state()$gate$;
revoke all on function public.eoh_admin_v3_access_state() from public,anon,authenticated;
grant execute on function public.eoh_admin_v3_access_state() to authenticated;
CREATE OR REPLACE FUNCTION public.has_admin_permission(permission_slug text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    select eoh_admin_v3_auth_private.live_totp() and exists (
        select 1
        from public.admin_user_roles aur
        join public.admin_roles ar
            on ar.id = aur.role_id
        join public.admin_role_permissions arp
            on arp.role_id = ar.id
        join public.admin_permissions ap
            on ap.id = arp.permission_id
        where aur.user_id = auth.uid()
          and ap.slug = permission_slug
    );
$function$;
CREATE OR REPLACE FUNCTION public.is_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    select eoh_admin_v3_auth_private.live_totp() and exists (
        select 1
        from public.admin_user_roles aur
        join public.admin_roles ar
          on ar.id = aur.role_id
        where aur.user_id = auth.uid()
    );
$function$;
CREATE OR REPLACE FUNCTION public.is_super_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
    select eoh_admin_v3_auth_private.live_totp() and exists (
        select 1
        from public.admin_user_roles ur
        join public.admin_roles r on r.id = ur.role_id
        where ur.user_id = auth.uid()
          and r.slug = 'super_admin'
    );
$function$;
CREATE OR REPLACE FUNCTION creator_release_v2.capabilities()
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=creator_release_v2.identity(); c creator_release_v2.settings%ROWTYPE; m creator_release_v2.members%ROWTYPE; editor boolean;
BEGIN
 SELECT * INTO STRICT c FROM creator_release_v2.settings WHERE singleton;
 SELECT * INTO m FROM creator_release_v2.members WHERE user_id=u;
 SELECT eoh_admin_v3_auth_private.live_totp() AND EXISTS(SELECT 1 FROM public.creator_editor_members WHERE user_id=u AND active) INTO editor;
 RETURN jsonb_build_object('contract',2,'notice_revision',c.notice_revision,
  'submit',c.intake_enabled AND coalesce(m.can_submit,false),'review',c.intake_enabled AND editor AND coalesce(m.can_review,false),
  'publish',c.publication_enabled AND editor AND coalesce(m.can_publish,false),'withdraw',editor AND coalesce(m.can_publish,false),'files',false);
END $function$;
CREATE OR REPLACE FUNCTION creator_release_v2.mutate(p_action text, p_id uuid, p_expected integer, p_request uuid, p_data jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=creator_release_v2.identity(); c creator_release_v2.settings%ROWTYPE; m creator_release_v2.members%ROWTYPE;
 s public.creator_submissions%ROWTYPE; w creator_release_v2.workflow%ROWTYPE; old creator_release_v2.events%ROWTYPE;
 editor boolean; fp text; v_body text; message text; next_state text; event_type text; prev integer; result jsonb; kind text; lang text; heading text; abstract text;
BEGIN
 IF p_id IS NULL OR p_request IS NULL OR p_expected IS NULL OR p_expected<0 OR p_action IS NULL OR
 p_action NOT IN ('submit','start_review','return','revise','approve','reject','publish','withdraw','note') OR
 jsonb_typeof(p_data) IS DISTINCT FROM 'object' OR octet_length(p_data::text)>200000 THEN
  RAISE EXCEPTION 'Invalid request' USING errcode='22023';
 END IF;
 SELECT * INTO STRICT c FROM creator_release_v2.settings WHERE singleton FOR SHARE;
 SELECT * INTO m FROM creator_release_v2.members WHERE user_id=u FOR SHARE;
 SELECT eoh_admin_v3_auth_private.live_totp() AND EXISTS(SELECT 1 FROM public.creator_editor_members WHERE user_id=u AND active) INTO editor;
 -- Authorization precedes replay; revoked members cannot replay requests.
 IF p_action IN ('submit','revise') THEN
  IF NOT c.intake_enabled OR NOT coalesce(m.can_submit,false) THEN RAISE EXCEPTION 'Intake closed' USING errcode='42501'; END IF;
 ELSIF p_action='publish' THEN
  IF NOT c.publication_enabled OR NOT editor OR NOT coalesce(m.can_publish,false) THEN RAISE EXCEPTION 'Publication closed' USING errcode='42501'; END IF;
 ELSIF p_action='withdraw' THEN
  -- Emergency withdrawal remains possible when the publication switch is off.
  IF NOT editor OR NOT coalesce(m.can_publish,false) THEN RAISE EXCEPTION 'Publisher required' USING errcode='42501'; END IF;
 ELSE
  IF NOT c.intake_enabled OR NOT editor OR NOT coalesce(m.can_review,false) THEN RAISE EXCEPTION 'Reviewer required' USING errcode='42501'; END IF;
 END IF;
 -- Serialize same request ID; fingerprint includes action, ID, expected version and payload.
 PERFORM pg_advisory_xact_lock(hashtextextended(p_request::text,0));
 fp:=encode(sha256(convert_to(jsonb_build_array(p_action,p_id,p_expected,p_data)::text,'UTF8')),'hex');
 SELECT * INTO old FROM creator_release_v2.events WHERE request_id=p_request;
 IF FOUND THEN
  IF old.actor_id<>u OR old.fingerprint<>fp THEN RAISE EXCEPTION 'Request collision' USING errcode='42501'; END IF;
  RETURN old.result;
 END IF;
 message:=nullif(btrim(p_data->>'message'),'');
 IF length(message)>4000 THEN RAISE EXCEPTION 'Message too long' USING errcode='22023'; END IF;
 IF p_action='submit' THEN
  heading:=btrim(p_data->>'title'); abstract:=nullif(btrim(p_data->>'summary'),'');
  v_body:=btrim(p_data->>'body'); kind:=p_data->>'kind'; lang:=p_data->>'language';
  IF p_expected<>0 OR heading IS NULL OR length(heading) NOT BETWEEN 1 AND 180 OR
   length(abstract)>4000 OR v_body IS NULL OR length(v_body) NOT BETWEEN 10 AND 40000 OR
   kind IS NULL OR kind NOT IN ('story','article') OR lang IS NULL OR lang NOT IN ('tr','en','ru','de','es','fr','pt','zh-CN','ar') OR
   p_data->'rights' IS DISTINCT FROM 'true'::jsonb OR p_data->'public_consent' IS DISTINCT FROM 'true'::jsonb OR
   p_data->>'notice_revision' IS DISTINCT FROM c.notice_revision OR
   p_data - ARRAY['title','summary','body','kind','language','rights','public_consent','notice_revision'] <> '{}'::jsonb THEN
    RAISE EXCEPTION 'Invalid text submission, rights or notice' USING errcode='22023';
  END IF;
  INSERT INTO public.creator_submissions(id,creator_user_id,title,summary,content_type,language_code,rights_attested,status,preferred_channels,preferred_social_platforms)
   VALUES(p_id,u,heading,abstract,kind,lang,true,'submitted',ARRAY['stories'],ARRAY[]::text[]) RETURNING * INTO s;
  INSERT INTO creator_release_v2.workflow(submission_id,body,notice_revision) VALUES(p_id,v_body,c.notice_revision) RETURNING * INTO w;
  prev:=0; next_state:='submitted'; event_type:='received';
 ELSE
  SELECT * INTO s FROM public.creator_submissions WHERE id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not available' USING errcode='42501'; END IF;
  SELECT * INTO w FROM creator_release_v2.workflow WHERE submission_id=p_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Not a V2 submission' USING errcode='42501'; END IF;
  IF (p_action='revise' AND s.creator_user_id<>u) OR (p_action<>'revise' AND s.creator_user_id=u) THEN
   RAISE EXCEPTION 'Independent reviewer or owner required' USING errcode='42501';
  END IF;
  IF p_expected<>w.version THEN RAISE EXCEPTION 'Stale version' USING errcode='40001'; END IF;
  prev:=w.version; next_state:=s.status;
  CASE p_action
   WHEN 'start_review' THEN IF s.status<>'submitted' THEN RAISE EXCEPTION 'Invalid state'; END IF; next_state:='in_review';
   WHEN 'return' THEN IF s.status<>'in_review' OR message IS NULL THEN RAISE EXCEPTION 'Review and reason required'; END IF; next_state:='revision_requested';
   WHEN 'revise' THEN
    v_body:=btrim(p_data->>'body');
    IF s.status<>'revision_requested' OR v_body IS NULL OR length(v_body) NOT BETWEEN 10 AND 40000 OR v_body=w.body OR
     p_data->'rights' IS DISTINCT FROM 'true'::jsonb OR p_data->'public_consent' IS DISTINCT FROM 'true'::jsonb OR p_data->>'notice_revision' IS DISTINCT FROM c.notice_revision OR
     p_data-ARRAY['body','rights','public_consent','notice_revision']<>'{}'::jsonb THEN RAISE EXCEPTION 'Invalid revision'; END IF;
    -- Body history is not exposed by the old summary-history table; retain only
    -- the actual workflow audit, not a hidden extra copy of the prior body.
    UPDATE creator_release_v2.workflow SET body=v_body,notice_revision=c.notice_revision,approved_by=NULL WHERE submission_id=p_id;
    next_state:='in_review';
   WHEN 'approve' THEN IF s.status<>'in_review' THEN RAISE EXCEPTION 'Invalid state'; END IF;
    UPDATE creator_release_v2.workflow SET approved_by=u WHERE submission_id=p_id; next_state:='approved';
   WHEN 'reject' THEN IF s.status<>'in_review' OR message IS NULL THEN RAISE EXCEPTION 'Review and reason required'; END IF; next_state:='rejected';
   WHEN 'publish' THEN
    IF s.status<>'approved' OR w.approved_by IS NULL OR w.content_id IS NOT NULL OR w.notice_revision<>c.notice_revision OR NOT s.rights_attested OR
      EXISTS(SELECT 1 FROM public.creator_submission_files WHERE submission_id=p_id) THEN RAISE EXCEPTION 'Not publishable'; END IF;
    INSERT INTO public.content_items(title,summary,body,type,status,language,published_at)
      VALUES(s.title,s.summary,w.body,(CASE s.content_type WHEN 'story' THEN 'story' ELSE 'essay' END)::public.content_type,'published',s.language_code,now()) RETURNING id INTO w.content_id;
    UPDATE creator_release_v2.workflow SET content_id=w.content_id WHERE submission_id=p_id;
    next_state:='published';
   WHEN 'withdraw' THEN
    IF s.status<>'published' OR w.content_id IS NULL OR message IS NULL THEN RAISE EXCEPTION 'Published item and reason required'; END IF;
    UPDATE public.content_items SET status='archived',published_at=NULL,updated_at=now() WHERE id=w.content_id AND status='published';
    IF NOT FOUND THEN RAISE EXCEPTION 'Publication linkage mismatch'; END IF;
    next_state:='archived';
   WHEN 'note' THEN IF s.status NOT IN ('submitted','in_review','revision_requested','approved') OR message IS NULL THEN RAISE EXCEPTION 'Note not allowed'; END IF;
   ELSE RAISE EXCEPTION 'Invalid action';
  END CASE;
  IF p_action<>'revise' AND p_data-ARRAY['message']<>'{}'::jsonb THEN RAISE EXCEPTION 'Unexpected field'; END IF;
  UPDATE public.creator_submissions SET status=next_state,updated_at=now() WHERE id=p_id;
  UPDATE creator_release_v2.workflow SET version=version+1 WHERE submission_id=p_id RETURNING * INTO w;
  event_type:=CASE p_action WHEN 'note' THEN 'editor_note' ELSE next_state END;
 END IF;
 INSERT INTO public.creator_review_events(submission_id,event_type,message,editor_user_id)
 VALUES(p_id,event_type,CASE WHEN p_action IN ('submit','revise') THEN NULL ELSE message END,CASE WHEN p_action IN ('submit','revise') THEN NULL ELSE u END);
 result:=jsonb_build_object('id',p_id,'status',next_state,'version',w.version);
 INSERT INTO creator_release_v2.events(request_id,submission_id,actor_id,action,previous_version,new_version,fingerprint,result)
 VALUES(p_request,p_id,u,p_action,prev,w.version,fp,result);
 RETURN result;
END $function$;
CREATE OR REPLACE FUNCTION creator_release_v2.read_workflow(p_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE u uuid:=creator_release_v2.identity(); s public.creator_submissions%ROWTYPE; w creator_release_v2.workflow%ROWTYPE; editor boolean;
BEGIN
 SELECT * INTO s FROM public.creator_submissions WHERE id=p_id;
 IF NOT FOUND THEN RAISE EXCEPTION 'Not available' USING errcode='42501'; END IF;
 SELECT eoh_admin_v3_auth_private.live_totp() AND EXISTS(SELECT 1 FROM creator_release_v2.members m JOIN public.creator_editor_members e USING(user_id) WHERE m.user_id=u AND e.active AND (m.can_review OR m.can_publish)) INTO editor;
 IF s.creator_user_id<>u AND NOT editor THEN RAISE EXCEPTION 'Not available' USING errcode='42501'; END IF;
 SELECT * INTO w FROM creator_release_v2.workflow WHERE submission_id=p_id;
 IF NOT FOUND THEN RETURN NULL; END IF;
 RETURN jsonb_build_object('id',s.id,'status',s.status,'version',w.version,'body',w.body,'notice_revision',w.notice_revision);
END $function$;
alter policy "creator_editor_add_notes_v1" on "public"."creator_review_events" with check ((select eoh_admin_v3_auth_private.live_totp()) and (((event_type = 'editor_note'::text) AND (editor_user_id = ( SELECT auth.uid() AS uid)) AND (EXISTS ( SELECT 1
   FROM public.creator_editor_members em
  WHERE ((em.user_id = ( SELECT auth.uid() AS uid)) AND (em.active = true)))) AND (EXISTS ( SELECT 1
   FROM public.creator_submissions s
  WHERE (s.id = creator_review_events.submission_id))))));
alter policy "creator_editor_read_review_events" on "public"."creator_review_events" using ((select eoh_admin_v3_auth_private.live_totp()) and ((EXISTS ( SELECT 1
   FROM public.creator_editor_members em
  WHERE ((em.user_id = ( SELECT auth.uid() AS uid)) AND em.active)))));
alter policy "creator_revision_editor_read" on "public"."creator_revision_history" using ((select eoh_admin_v3_auth_private.live_totp()) and ((EXISTS ( SELECT 1
   FROM public.creator_editor_members em
  WHERE ((em.user_id = ( SELECT auth.uid() AS uid)) AND (em.active = true))))));
alter policy "creator_editor_read_submission_files" on "public"."creator_submission_files" using ((select eoh_admin_v3_auth_private.live_totp()) and ((EXISTS ( SELECT 1
   FROM public.creator_editor_members em
  WHERE ((em.user_id = ( SELECT auth.uid() AS uid)) AND em.active)))));
alter policy "creator_editor_read_submissions" on "public"."creator_submissions" using ((select eoh_admin_v3_auth_private.live_totp()) and ((EXISTS ( SELECT 1
   FROM public.creator_editor_members em
  WHERE ((em.user_id = ( SELECT auth.uid() AS uid)) AND em.active)))));
alter policy "creator_editor_read_registered_private_files_v1" on "storage"."objects" using ((select eoh_admin_v3_auth_private.live_totp()) and (((bucket_id = 'echoes-creator-submissions'::text) AND (EXISTS ( SELECT 1
   FROM public.creator_editor_members em
  WHERE ((em.user_id = ( SELECT auth.uid() AS uid)) AND (em.active = true)))) AND (EXISTS ( SELECT 1
   FROM (creator_submission_files sf
     JOIN public.creator_submissions s ON ((s.id = sf.submission_id)))
  WHERE ((sf.storage_path = objects.name) AND (sf.creator_user_id = s.creator_user_id)))))));
create function eoh_admin_v3_auth_private.editor_state() returns jsonb
language sql stable security definer set search_path='' as $gate$
 select jsonb_build_object('contract',1,'actor',auth.uid(),'eligible',x.eligible,'authorized',x.eligible and eoh_admin_v3_auth_private.live_totp())
 from (select exists(select 1 from public.creator_editor_members e where e.user_id=eoh_admin_v3_auth_private.session_actor(false) and e.active) as eligible) x
$gate$;
revoke all on function eoh_admin_v3_auth_private.editor_state() from public,anon,authenticated;
grant execute on function eoh_admin_v3_auth_private.editor_state() to authenticated;
create function public.eoh_creator_editor_mfa_state() returns jsonb language sql stable security invoker set search_path='' as $gate$select eoh_admin_v3_auth_private.editor_state()$gate$;
revoke all on function public.eoh_creator_editor_mfa_state() from public,anon,authenticated;
grant execute on function public.eoh_creator_editor_mfa_state() to authenticated;
commit;
