# Required MFA candidate — 2026-12-30
Source-only branch from the verified Main onboarding baseline. No production deployments, migrations, or accounts modified. Do not merge or execute review SQL without a separate go/no-go decision.

## Implemented in this candidate
- Canonical login and Dashboard fail closed until the server confirms live session, verified TOTP-backed AAL2, and an existing role. The Dashboard is hidden by default, and its data initialization follows the initial authorization gate. A final check precedes display. Fresh login goes to MFA when necessary; failed verification does not regenerate a factor. Logout and session changes hide the dashboard.
- Shared role helpers updated in review SQL without granting any new roles. Creator editor uses a separate eligibility/capability check and its editorial branches are gated; owner self-service rules are not changed. Legacy administrative entry pages redirect to Admin V3; confirm that their distinct workflows have equivalent routes before activating these redirects. TV control is not activated or changed.
- SQL includes draft forward and rollback scripts for review; neither has been applied to production. Compare exact live function and policy definitions and privileges again before any rollout. Do not run the review scripts on managed staging as-is.
- Browser SDK version pinned to the existing onboarding version for the modified Admin/Creator pages.

## Evidence
- 35/35 Node tests: 19 enrollment/MFA state machine, 12 gate outcomes and four source checks.
- 21/21 synthetic RLS/authorization assertions in a rollback-only isolated PostgreSQL transaction.
- 10/10 separate scenarios executing the candidate session, capability and admin helper code against synthetic fixture tables in PostgreSQL, rolled back; no actual account or token used.
- Tests are not a live HTTP/browser or full-schema Creator workflow acceptance. The actual combined production policy migration, endpoint, Creator workflow including ordinary submission, and older route equivalence still require verification. The central assignment integration is not merged into this branch.

## Release gates
1. Verify current live baseline matches the reviewed schema/code and that every privileged old route, direct API, storage permission and editorial action is covered.
2. Rehearse forward and reverse migration against a representative isolated schema and verify direct authenticated/anonymous HTTP, actual browser login, session revocation, ordinary content and creator regressions. Do not copy production data.
3. Confirm both existing super admin recovery paths, rollback order and exact versions; request production approval before activation.
4. After enforced MFA is accepted, integrate the separately accepted Salkım/central assignments package; keep operational permissions distinct.
