# Echoes 5 — P26–P28 protected producer/catalog/profile staging checkpoint
Date: 2026-12-26. Test branch: test/shared-session-20261225; baseline: 842434ccb9b40348ee1bbcf21b84327624800ce4.
Private owner-only acceptance Site v35, source cd58b5fc44d0080951ee45d22cefea4e9c8f2228. Successful private deployment; one allowed account, no groups or external visitors. Main, integration branch, production database and live portal untouched.

## Implemented
- Common-session scoped author/reviewer and Market/Collection manager checks (no permanent assignments added).
- No-code producer profile, Market digital and Collection physical product drafts, independent review/return/resubmit/approve, ownership checks, version conflict protection and replay-safe mutations.
- Up to six capped PNG gallery previews from PNG/JPEG/WebP, cover/reorder/remove and independently approved history; content language selection for nine languages. Profile and product data are persisted in isolated staging.
- Physical approved items enter the existing commerce catalogue unpublished; existing commerce management controls publication/withdrawal. Buyer storefront projects published physical products only; no private originals, paths, or unpublished entries.
- Post-placement approved content/gallery updates preserve existing commerce price/stock; no arbitrary stock or payment mutation.
- Digital master selector limited to the creator's own existing uploaded synthetic submission; digital review does not activate sale or delivery. Actual digital master hash/version-bound delivery and entitlement adapter are still gated.

## Evidence
- Applied staging migration 20261226075146 isolated_producer_catalog_profile_workflow (project ymxpbkviadypsvahrqwt); private RLS protected tables with no direct role grants; safe RPCs only.
- Actual PostgreSQL rollback acceptance returned PRODUCER_CATALOG_PROFILE_ROLLBACK_ACCEPTANCE_OK. Covered anonymous/unassigned denial, owner-only drafts, profile independent approval and return/resubmit, exact replay, stale edit rejection, section isolation, invalid gallery/foreign master rejection, digital placement denial, physical placement/publish/withdraw/republish, buyer projection, gallery/history preservation, no stock overwrite, and wallet/ledger/order unchanged. After rollback: producer records 0, events 0, commerce products 3, variants 3. No persistent test business records.
- Node acceptance suite 66/66 (62 previous plus 4 producer/catalog tests); syntax and diff checks passed.
- Local browser UI-only mocked bridge preview rendered profile form and saved a synthetic draft; real database RPC behavior tested separately above. Temporary preview harness excluded from deployment and repository.

## Remaining acceptance and restrictions
- Authenticated phone end-to-end verification; new form interface in Turkish only although all nine content languages selectable; translation and RTL visual acceptance remaining.
- No active department manager assignments created by this operation; Super Admin retains the assignment responsibility. Existing scoped creator roles unchanged.
- Public production galleries, full-resolution storage and actual digital file delivery are not enabled; later stock adjustments need the controlled stock operation instead of catalogue overwrite, and external links/cookies remain separate planned work.
- Do not copy staging records or credentials into production. Do not merge to Main until the finite all-area acceptance and backup gates are complete.
