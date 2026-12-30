# Admin V3 combined mobile acceptance — 2026-12-30

Candidate parent: 1c5e69b03ae01bda9fde7200791b3640ec7bb2d1. Main before verification: 67ae7d02c4de736547f526d4a1edc80d6b5e4310.

## Browser findings and correction
The real Chromium browser initially rendered the central assignment form but native submit events did not reach its handler. The host iframe sandbox omitted allow-forms. Added only the allow-forms token so native submit events (including keyboard submission) work. The actual panel retains CSP `connect-src 'none'; form-action 'none'`; JavaScript prevents native navigation and operations travel through its actor-bound, exact-origin parent bridge. No top navigation, pop-ups, or download tokens. Cache-busted the two host script references. Added static regression assertion.

The first test-only super shell also inherited the scoped CSS guard; corrected only the QA shell. The account-switch fixture originally observed the previous document before navigation; the runner now waits for its exact navigation token. Neither fixture correction is a production authorization change.

## Observed results
- Real Chrome / browser preview, 360 CSS px: 16/16 checks.
- Real Chrome / browser preview, 390 CSS px: 16/16 checks.
- Result text observed: "BAŞARILI — 32/32 mobil arayüz kontrolü geçti." At both widths: disabled intake; initial MFA redirect; central role/candidate assignment; scoped Salkım proposal; independent approve/reject; existing applicant login; draft/submit and notice revision; another applicant cannot see that record; lead MFA redirect; leader approval and orientation; task and published notice; member task start/review; leader acceptance; central suspension; paused intake withdrawal; RTL, horizontal overflow checks, logout.
- Node regression suite: 103/103 passed.
- Production-shaped SQL against isolated Supabase staging using translated fixture namespace and one rollback-only transaction: rollback_clean=true. Role scopes, actual SQL mutation transitions, cross-scope denials, canonical IDs, intake flags and anonymous privileges verified. No persistent new schema or test records.
- Browser exercised actual candidate UI and contracts with **synthetic in-memory auth/RPC fixture** and a test-only super host shell, not actual Supabase HTTP auth or endpoints. No real TOTP challenge, production Dashboard browser acceptance, or physical Android device in this run. Final paired real staging browser/API test still required. Treat the test results as layer-specific, not as production launch acceptance.
- No production schema, credentials, role, or Main changes. Real intake stays disabled. The legal notice/controller/contact remains unresolved.

## Reproducibility
`tests/mobile-acceptance/README.md` and builder produce the local fixture-only harness. Never publish the generated test build.
