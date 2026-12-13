# Isolated staging content acceptance — 2026-12-13

Scope: explicit user approval; only project `ymxpbkviadypsvahrqwt` (echoes-response-staging), organization free plan. Main, production, Oracle, Admin V3, existing backups and real-user data were not modified.

## Applied and verified

- Target relation metadata confirmed both objects absent immediately before installation.
- Native apply_migration `isolated_synthetic_content_reader` returned success. Applied the committed schema proposal with its same-transaction staging acknowledgement.
- Table RLS enabled; reader view has security_invoker=true and security_barrier=true.
- Executed the rollback-only acceptance proposal successfully: published/draft isolation, private file_path denial, anonymous INSERT/UPDATE denial, published edit visibility, withdrawal, and unconfigured authenticated-reader denial.
- Confirmed rollback left zero reserved acceptance fixtures.
- Inserted exactly three approved synthetic HTTP fixtures, then archived those exact three without deleting any rows. Metadata confirmed all archived, synthetic_only=true, published_at=null. Anonymous SQL reader count after archiving: zero.
- Local regression: 82 passed, zero failed. Metadata preflight: 24 description pages, 45 noindex pages, no changes.

## HTTP acceptance remains blocked

Initial SQL calls timed out and diagnostics reported hibernation despite ACTIVE_HEALTHY project metadata. Later SQL and diagnostic calls became available without restart, restore, paid operation or configuration change.

A real request using the existing enabled publishable key reached HTTP 526 (Invalid SSL certificate), identifying a hibernation-pool origin. The production reader factory also returned a real 526 error on its first EN request; the nine-language HTTP loop stopped there. AR/other languages and HTTP private-column/write denials were therefore NOT executed. Their SQL equivalents passed, but this does not establish HTTP acceptance.

No TLS bypass, firewall change, key creation/rotation, project restart, or security/configuration repair was attempted. Provider remains unactivated in the portal; no real key was committed. Existing SQL proposal headers describe their historical prepared state; this report records their actual execution.

## Boundaries and next work

The two new objects remain in staging with three archived synthetic rows. This package is a synthetic reader boundary, not a complete authenticated editor/CMS workflow or a production release.

Resolve the staging origin certificate/hibernation routing issue through the provider administration/support path separately; current authorization does not permit changing security settings. Then re-run the controlled fixture HTTP acceptance and archive its fixtures. Browser/physical-device Chrome/Safari acceptance and live portal publication are still pending.

Diagnostics also surfaced existing security/performance findings outside the two-object scope; none were altered. In particular, review intended authenticated SECURITY DEFINER RPC exposure and the wallet function search_path before production acceptance:
- https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable
- https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable

No Main merge or publication was performed.
