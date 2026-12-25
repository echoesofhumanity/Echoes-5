# Echoes-5 — synthetic section management acceptance (2026-12-25)

Scope: isolated staging only. The production branch, live portal, external server, and financial reviewer assignments are untouched. No new candidate entitlement was seeded.

## Commerce
- One explicit section-management override: Market (digital market/Academy/Media) or Collection (physical collection), or none.
- Catalog manager receives only the assigned products and minimal order-line status (no buyer, balance, price or mixed order totals). The manager can publish/withdraw only an assigned synthetic product; a digital item must be file-ready before publication.
- Scoped managers cannot invoke the legacy cross-catalog financial/fulfilment reviewer, including request replay. Personal buyer access stays intact. Unassigned legacy users retain existing permissions until the super-admin sets an explicit override. Revocation does not restore legacy management.
- Other channel/kind combinations are excluded from either management scope instead of guessing ownership.

## Content
- Explicit independent Producer, Home, About, and Institutional (Vision/Mission/Manifesto) scopes; each is author or independent reviewer, or none.
- All seven existing private writer functions and eleven read/storage policies now check effective scope. Existing public published-content policies kept. Ownership alone does not bypass scoped revocation.
- Existing standalone Home, About, Institutional writers now query their respective effective membership. Their current independent login flow is unchanged. Producer uses the common session broker.
- Scope assignment is available in the new Section Permissions panel for the existing synthetic delegation admin. Scope and catalog mutations use version/request checks, audit, and serialized server authorization.

## Verified
- SQL transaction test: explicit assignment, stale/replay, admin denial, Market/Collection cross-catalog denial and publication allowed in assigned scopes, legacy financial reviewer suppressed; Producer/Home/About/Institutional draft creation and cross-scope write/read denial; revocation; unchanged wallets, ledger, orders, lines, variants, returns, reservations, entitlements; rollback, zero persistent scope and audit rows.
- 58 common-session Node automated tests pass, including five new tests for exact scope contract, actor validation, broker allowlist, receipts, and frame revocation.
- No real file transfer or mobile end-to-end login conducted in this step. No automatic permanent role grants. No claim of live portal readiness.

Migration: stage_section_scope.sql (isolated test project only, not a production migration).
Acceptance: stage_section_scope_acceptance.sql (transactional rollback).
