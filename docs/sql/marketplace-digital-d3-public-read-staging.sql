-- Echoes Marketplace D3 — public-safe digital listing projection, STAGING ONLY.
-- Depends on docs/sql/marketplace-digital-d2-staging-schema.sql
-- Not executed. No GRANT, no RLS policies, no production publication.
-- SECURITY INVOKER ensures table RLS is not bypassed by the view owner.
BEGIN;
CREATE OR REPLACE VIEW echoes_digital_stage.public_digital_catalog
WITH (security_invoker = true, security_barrier = true)
AS
SELECT
  l.id AS listing_id,
  s.slug AS store_slug,
  s.display_name AS store_name,
  l.kind AS category,
  en.title AS title_en,
  en.description AS description_en,
  l.ec_reference_price AS reference_price_ec,
  l.license_code AS license_code,
  l.territory_policy AS territory_policy
FROM echoes_digital_stage.digital_listings AS l
JOIN echoes_digital_stage.stores AS s
  ON s.id = l.store_id AND s.creator_id = l.creator_id
JOIN echoes_digital_stage.creators AS c
  ON c.id = l.creator_id
JOIN echoes_digital_stage.listing_localizations AS en
  ON en.listing_id = l.id AND en.language = 'en'
WHERE l.status = 'published'
  AND l.checkout_enabled = false
  AND l.consent_confirmed = true
  AND l.rights_reviewed = true
  AND c.verification_state = 'verified'
  AND c.publication_consent = true
  AND s.status = 'published'
  AND EXISTS (
    SELECT 1 FROM echoes_digital_stage.digital_assets a
    WHERE a.listing_id = l.id AND a.role = 'preview'
  )
  AND EXISTS (
    SELECT 1 FROM echoes_digital_stage.digital_assets a
    WHERE a.listing_id = l.id AND a.role = 'deliverable'
  );
REVOKE ALL ON echoes_digital_stage.public_digital_catalog FROM PUBLIC, anon, authenticated;
COMMIT;

-- Before enabling reads, a separately reviewed server endpoint must use
-- least-privilege table policies and explicit grants. The view alone cannot
-- authorize browser access. Never expose digital_assets.private_object_key,
-- rights_evidence.private_evidence_key or creators.private_subject_id.
