# Echoes-5 — staging cleanup, access boundary and source preflight (27 Dec 2026)
Scope: isolated synthetic staging and read-only GitHub preflight. No Main writes, no production identity/data, no external services. This is not final launch authorization.

## Cleanup closed
- Existing Home, About, Vision and Projects test records already archived/withdrawn (each v5), and their four staged public projections contain 0 rows. Previous three creator test submissions already archived. Do not repeat.
- P11 "Echoes Test Eğitim" ready v7 was withdrawn v8 and archived v9; "Echoes Test Ders Dosyası" confirmed v2 -> withdrawn v3; synthetic category active v1 -> archived/inactive v2. Four normal RPC audit events, atomically guarded by exact version/title/synthetic scope and existing isolated test roles. Direct readback verified; no file deletion, binary 306 bytes preserved. P11 never had a public projection. No actual user login asserted.
- Three baseline commerce fixtures (Collection physical, Academy text, Media text) remain published ONLY as marked test_only=true in the isolated test database for historical/regression use; ad hoc Echoes Test Tişörtü already unpublished. Producer profile and Market reference remain approved internal test records; Collection placed but not published. Preserve audit/order history and baseline fixtures; never import them to production. No money or inventory movement.

## Direct staging security boundary
- All 76 private-schema tables retain RLS; no direct anon/authenticated SELECT, INSERT, UPDATE or DELETE table grants on those 76.
- In public schema 17 staging physical tables have RLS; 3 public-projection views have security_invoker and security_barrier. No direct anonymous or authenticated table-level INSERT/UPDATE/DELETE grants on the 20 inspected staging relations. Narrow anon column privileges for published projections are intentional.
- Live SQL role-context tests: 4/4 public projections empty after cleanup; 9/9 chosen private tables reject direct anon SELECT; all 16 authenticated private staging tables project zero records for an unassigned synthetic subject. This is not actual sign-in or exhaustive cross-role acceptance.
- 51 public-named staging RPCs inspected; only 6 explicitly anonymous reader/verification RPCs permit anon EXECUTE, none of those 51 wrappers are SECURITY DEFINER. Private function-level authorization remains authoritative.
- 7/7 staging storage buckets private; direct database storage-object reads return no data/deny for anon and unassigned subject. No malware scanning or actual download claim. Earlier P31/P35 generic publication bypass fixed and tested, private Site v44.
- Remaining Auth leaked-password-protection warning recorded separately; no paid service enabled.

## Read-only source preflight
- Repository is public; GitHub reports Pages enabled and default branch main. The connector rejects the specific Pages settings endpoint; **publishing source branch/folder still unverified**. Check before any production deployment.
- Main and backup/pre-final-main-20261221-82bf634 both at 82bf6342f65b5720b8c38482a56e1e5a9c298310, confirmed unchanged.
- Prior final backup backup/pre-reconcile-final-20261226-4d59f89 at 4d59f89434178a13907562a29ef152cc1445f673; test backup backup/pre-reconcile-test-20261226-4e895e0 at 4e895e098e2c67b0fe3491cb89fcb9accd726610.
- Candidate inspected at 86f5f60c805fe2f66ed7b2d7f104c42c2d04badd before this report. 122 commits ahead, 0 behind main. Full recursive Git trees NOT truncated: main 863 blobs, previous final 1,149 blobs, candidate 1,264 blobs. Zero missing source files from either baseline. 116 changed main blobs / 33 changed previous final blobs. Not all modifications re-reviewed in this step.
- 36/36 protected TV blobs exact prior hashes, 14/14 Admin V3 blobs exact main hashes. 80/80 inventory source references (59 unique paths) present.
- 12/12 staging config JS files inspected: disabled where enable flag present, publishable/staging keys empty, no detected secret-key literals. Root and sampled staging entry HTML no detected credential literal; no assertion of a repository-wide secret scan. Private Site active config never copied into candidate. Staging pages and documentation must not be treated as production data; distinguish public release artifact from test-only source.
- Main source integration is not authorized by this document. Before final approval verify Pages publication source, 9-language/mobile UX issues, release-scope config and rollback, privacy/cookies and external integrations. No manual phone repeats needed.

## Next closure package
1. Fix bounded UI issues (P01 approval wording across 9 languages, P02 stale dirty indicator/long-form save access, P11 mandatory review-note label); validate only changed flows and mobile layout.
2. Confirm production publishing source, safe build/config, source rollback. Main write requires explicit final approval.
3. Final cookies/privacy and external service gates; until verified, no real payment/delivery/TV/live/meeting/public emergency functions enabled.
