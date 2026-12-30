# Volunteer portal entry — integration candidate (2026-12-30)

Scope: isolated candidate branch only. The main branch and live Supabase project are not changed. No real enrollment or production activation.

## Entry and permissions
- Existing portal Volunteers hero and final CTA link to volunteer-application.html, not an admin workspace.
- The page reuses the existing portal Supabase configuration and verified authentication session; it does not register accounts, create roles, redirect applicants to MFA enrollment, or transmit password fields through a form post.
- The server public availability RPC returns only service/intake flags and the approved public notice when open. All operational RPCs remain authenticated; leader access is separately scoped to a current approved cluster and requires AAL2.
- New application drafts, edits and submission have a separate disabled-by-default intake switch. Opening requires a reviewed, nonempty notice revision and nine notice translations. Applicant create/save/submit carry the exact current revision; submission requires the current acknowledged draft. Pausing intake leaves existing account work and own withdrawal available.
- Cookie/privacy controller and rights-contact details remain unresolved per prior decisions; no approved notice is seeded. A revision must be immutable, uniquely identify the approved nine-language bundle, and be updated only by the release operator under the shared advisory lock. Do not enable intake before legal and identity onboarding acceptance. There is no public sign-up in this candidate.
- No document upload/download or protected case access; no synthetic credentials or real applicant data embedded.

## Verification
- Node regression pack: 102 passed, zero failures (all tests/*.test.cjs and tests/*.test.mjs).
- Synthetic PostgreSQL integration probe in the isolated staging project: rollback_clean=true. Existing central approval, lead AAL2, application/approval/orientation/tasks/notice/handoff/suspension boundaries plus anonymous ACL, stale notice and paused intake create/save/submit denial, and own withdrawal survived. All test changes were rolled back. This is not a persistent migration.
- Chrome mobile DOM harness prepared in tests/volunteer-application-mobile.cjs, using only in-memory fixtures and blocking external network. Browser launch could not run in the current executor: Chromium wrapper exists, binary missing. Do not claim browser acceptance. Run on an executor with Playwright Chromium available, then repeat integrated staging acceptance against the actual candidate server and real Android viewport before approving Main.
- Must deploy backend and the changed client schema together in the isolated staging candidate, not partially or directly to production.

## Release order
1. Verify the actual isolated staging authentication and paired candidate API/UI; repeat browser login, paused and enabled intake, draft/submit/withdraw, independent leader approval and scope tests with synthetic records.
2. Verify migration plan, backups, rollback identities, existing production Super Admin lockout recovery, legacy permissions and no unintended access. Confirm Main remains unchanged.
3. Explicit production release approval; apply reviewed disabled schema and publish paired candidate only after final acceptance.
4. Enable operational work only after production verification. Separate intake release requires approved controller, rights contact, privacy notice bundle and verified-account onboarding. Never copy synthetic users or data to production.
