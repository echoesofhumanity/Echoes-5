# Production publication preflight — 27 December 2026

## Verified baseline
- GitHub Pages: public URL https://echoesofhumanity.github.io/Echoes-5/ ; Deploy from a branch, main / (root), HTTPS enforced. No custom domain configured at inspection. Main writes can trigger public publication.
- Last verified successful Pages workflow 50460918428: main, 82bf6342f65b5720b8c38482a56e1e5a9c298310, 19 December 2026.
- Main and backup/pre-final-main-20261221-82bf634 resolve to the identical commit above. Candidate before this preflight: integration/candidate-reconciled-20261226, 6b684e07a26eedb22f81533166092e94f740b163. Other pre-reconciliation backups retained.
- Main 863 blob entries; candidate 1267. Earlier source checks: 36 TV source blobs and 14 admin-v3 source blobs unchanged; earlier existing files preserved. Candidate and main existing production public client config blob unchanged. Staging configs disabled, no staging keys in candidate. No database or auth credential changes in this preflight.

## Release criteria (not deployment authorization)
1. Candidate-only notice and browser preference link. Nine languages, RTL, refusal/permission equal choices, optional globe gated. Storage choice expiry 180 days. Scope is technical, not full personal-data disclosure; confirm actual controller, contact, hosting/auth/media/commerce processing, retention and applicable terms before production launch. Relevant reference: KVKK Çerez Uygulamaları Hakkında Rehber, https://www.kvkk.gov.tr/SharedFolderServer/CMSFiles/fb193dbb-b159-4221-8a7b-3addc083d33f.pdf .
2. Market/Collection candidate still includes synthetic demo shopping, address and payment flows. Do not present as live transactions; no real payment or real personal data acceptance. Either explicitly retain demo-only scope with prominent labels or keep transactional entry disabled at launch; real transactions require separate readiness.
3. The root Pages build serves repository files; no staging credential, synthetic private dataset or privileged endpoint may be exposed. Review direct URLs and separate test fixtures from actual public entry points. Retain required content-reader adapters; do not wholesale remove content-workspace or protected TV/admin sources. Do not treat noindex or disabled UI buttons as access control.
4. Verify final release tree against exact Main/backup and approved candidate SHA; assert safe configurations, synthetic public projections clear, and intended external connection/consent behavior. Test public visitor routes, mobile, nine languages and RTL, auth/roles, media/commerce boundaries. The isolated staging site is not production.
5. Main merge/publication requires explicit approval of final release SHA and scope. Recheck Main head and backups immediately before merge. Confirm resulting Pages deployment SHA, successful workflow and public smoke checks.

## Rollback
Do not force-push or delete history. For an unacceptable release, create a forward rollback commit restoring the verified previous Main tree (82bf6342f65b5720b8c38482a56e1e5a9c298310 or the approved current pre-launch snapshot if changed). Ensure the target tree matches the snapshot; review and publish rollback, then verify Pages workflow and public routes. Source rollback cannot restore database state: do not undo production schema/data or switch credentials automatically; any separately authorized production data migration requires its own tested data rollback. Existing backup branch retained. No Main write performed.

## Remaining gates
Production data/control details; release scope and direct URL audit; external media endpoint playback/HTTPS readiness; final production config and permission checks; explicit release decision; post-deploy smoke. An actual custom domain change is a separate authorization. No real payment, paid service or production database operation authorized here.

## Focused technical validation
27 local DOM-mock scenarios passed: 9 languages, refusal, permission, withdrawal, expiry, root/nested link resolution, RTL and radio reload. Script parsing and all translation field counts passed. Not a production-browser or full legal acceptance test.
