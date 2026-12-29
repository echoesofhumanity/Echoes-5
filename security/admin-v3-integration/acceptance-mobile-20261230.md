# Admin V3 — 2026-12-30 isolated acceptance record

Scope: synthetic staging only. No production identity, database, Main, backup or public opening release writes. This record contains no account identifiers, credentials, private acceptance URLs or production security findings.

## Accepted
- Private mobile AAL2 login and one fresh replacement TOTP verified; disclosed test factor retired. Acceptance host rotation fix: 13/13 local automated checks (the live phone login was subsequently accepted).
- Five server-authorized work-area cards displayed on Android. Central appointment panel opened with its catalogue, candidate, and approval controls.
- Super Admin performed one department-admin assignment and one candidate-pool registration on Android. Both produced active version-1 records and audit entries. Candidate registration alone did not activate a cluster.
- Server-side rollback-only test harness used two distinct authorized synthetic domain actors; after pending submission no leader access/projection existed, self/candidate approval and cross-department proposals were denied, independent approval created scoped access and projected the same cluster, rejection did not, contradictory final decision was denied. Core methods not callable by app roles; anonymous submit/decide denied. Rollback left zero new records.
- Two explicitly marked pending fixtures were created with the isolated internal harness. On Android the independent Super Admin approved the workshop fixture and rejected the education fixture. The server independently confirmed approved scoped leader access, active volunteer projection and no outside-department access; rejected fixture had neither access nor projection.
- Cleanup retained evidence rather than deleting it: approved test cluster suspended, projection archived, candidate and department-admin grants revoked through central service routines (maintenance-harness reason). Zero active central department grants, candidates, clusters, pending proposals or active projections; five audit entries and two final decisions retained. Two pre-existing synthetic volunteer roles preserved.
- Complete empty-stage reverse-order rollback rehearsal succeeded in a single rolled-back transaction, using the exact repository restore-empty-volunteer-projection.sql and restore-empty-stage.sql. Only this test's archived fixtures were temporarily removed inside the rehearsal; pre/post counts confirm all evidence and installed schema/trigger survived rollback. Six new private tables RLS-enabled with no direct application-role table grants.

## Still required before production
- Actual department-admin and Salkım-leader authenticated mobile path acceptance (the positive submit above was a core-harness test, not a physical login).
- Reconcile the public opening candidate and Admin V3 candidate in a new controlled integration branch; protect the opening exclusions, nine languages, Arabic RTL and existing portal behavior. Their histories diverged (9 Admin V3 commits vs 2 release commits at inspection). Do not publish staging/test entry points or stage SQL.
- Production-target migration and legacy privileged-route/MFA review, real-account enrollment and safe recovery, production-specific rollback, remaining security review and launch approval are separate gates. Staging-specific migrations must not be executed against production.
- Stage security advisor: info notes for deny-by-default RLS without policies and existing leaked-password protection warning; independently verified no direct application-role table grants to the six central tables. No assertion of complete production security.
- Main and pre-final Main backup match at the previously verified SHA; public opening release is unchanged. No merge or live publication occurred.

Acceptance conclusion: isolated Super Admin assignment and decision flow passed; production rollout remains gated.
