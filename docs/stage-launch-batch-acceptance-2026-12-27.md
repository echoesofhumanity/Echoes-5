# Echoes-5 — 27 December 2026 consolidated staging acceptance
Scope: isolated staging only; no production, Main, external delivery, real users, money, or binding governance actions. Current owner-only Site v43. No additional manual Android tests required for these previously accepted representative flows.

| Areas | Evidence and status |
|---|---|
| P01–P04 | Actual synthetic Android representative writer/reviewer workflows, server records: P01 home v5 archived, P02 About v5 archived, P03 Vision v5 archived, P04 Projects v5 withdrawn. Prior P01 cover PostgreSQL rollback acceptance; actual Android P01/P04 attachment absent. P03 tested Turkish Vision, not manual repeats of all languages or pages. |
| P05–P06 | Historical server rollback and anonymous HTTP acceptance; no new real Auth test claimed. |
| P07–P09 | Historical server rollback and anonymous HTTP, protected scope and consent. Real case/public emergency delivery not enabled. |
| P10–P15 | Historical server rollback and anonymous HTTP; P11 actual synthetic Android file upload, return, revise, independent approval and ready v7. |
| P16–P20 | Historical server rollback and anonymous HTTP. TV/Radio engine/live external delivery separately gated. |
| P21–P25 | Historical server rollback and anonymous HTTP; P23–P25 specialized publishing gate verified 26 Dec. No real external social publication. |
| P26–P30 | Historical authorized commerce flows and read-only reconciliation; P26–P28 Android representative producer and catalog approval/publish, physical Collection withdrawal. Digital settlement and delivery not active in this stage. |
| P31, P35 | NEW actual PostgreSQL rollback test: dedicated consent/proof, approval, public projection and withdrawal work; generic shared CMS publish/read bypass reproduced. **Launch blocker until persistent patch and deployed client verified.** |
| P32–P34 | NEW actual PostgreSQL rollback test: role isolation, anonymous denial, scoped submit, identical replay, changed replay denial, self-review and cross-scope denial, independent review, stale rejection, withdrawal/closure, disabled delivery; P33 missing consent denied. No actual Auth login or external recording/meeting/message. |
| P36–P38 | Historical server rollback and anonymous HTTP; scope hardening and initial-scope control verified 26 Dec; representative P11 real transfer. |

Current direct read-only SQL: 76/76 tables in 13 private schemas with RLS enabled; no direct anon/authenticated SELECT/INSERT grants on those tables; 7/7 staging buckets private, 5 existing test objects. Current test-only fixture roles, assignments and items = 0 after rollback; zero existing P31/P35 generic published records. This is NOT a claim of exhaustive RLS policy or malware verification.

P31/P35 fix: replace exactly two existing guarded private function definitions to require specialized publication, denying shared publish/read for P31/P35 as well as existing P23–P25. Guard original function hashes and existing generic publications; no data or ACL change. Pre-patch rollback result generic_bypass=["P31","P35"]; patched transaction result generic_bypass=[] and P32–P34 and P31/P35 dedicated paths pass, including direct pre-consent denial and anonymous generic reader denial. Original function hash restored after rollback. Client changes prepared locally: shared-session/sections.js and shared/server-ui.js, regression test identity-common-acceptance.test.cjs. Local Node test suite 115/115 passed; mocked transport, not 115 live HTTP tests. Pending persistent isolated migration and candidate client deployment, then direct positive/negative retest. No Main change.

Other remaining work: synthetic publication cleanup, limited high-risk acceptance gaps not covered by existing evidence, documented UI issues (P01 approval label, long form save navigation, P02 stale dirty label, P11 review note), final security/mobile/language checks and launch preflight/rollback, cookie/privacy, external integrations (TV/Radio, payments/delivery if in scope). Do not repeat existing manual lifecycle tests. Closing 38/38 common-session connections is not closing all production/external launch gates.
