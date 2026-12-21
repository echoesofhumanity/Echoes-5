# Isolated creator/editor installation — 2026-12-13

User authorized the bounded staging writer package. Only ymxpbkviadypsvahrqwt was targeted; organization remains free. Main, production configuration, original creator/editor pages, Oracle, Admin V3 and backups were untouched.

## Installed and actually verified

Applied migration `20261213145725_isolated_creator_review_publication_boundary` (native apply_migration). Five new staging-prefixed tables, RLS and narrow authenticated SELECT access; no direct table writes. Three public SECURITY INVOKER RPCs delegate to three private implementations with pinned search_path, explicit identity/membership checks, independent reviewer/publisher checks, row locks, expected version and request replay protection. Private schema is not added to exposed API schemas. Creator submission additionally requires a server-controlled can_submit membership; no memberships persist yet.

The first migration attempt hit SQL syntax errors and rolled back completely; metadata confirmed absent schema/table before correction and successful installation. No destructive replacement was used.

Executed docs/sql/staging-creator-acceptance.sql with temporary synthetic UUID claims, NOT real Auth accounts. Actual PostgreSQL assertions passed for:
- anonymous private read/RPC denial and unregistered identity denial;
- own submission creation, identical request replay and conflicting replay denial;
- direct table-write denial and self-review denial;
- invalid MIME and oversize file-intent rejection;
- unapproved publication and stale version rejection;
- independent review, requested revision/history, approval and publication;
- exactly one public publication after replay, outsider row isolation, withdrawal;
- successful reserved file intent/replay, duplicate intent rejection, missing upload confirmation denial and approval blocked by unverified file.

Real anonymous HTTP calls to all three new RPCs returned 401 (denied). These calls used the existing publishable key without any user JWT.

All five tables and test publications were checked empty after ROLLBACK. No real users or application rows were read. Security advisor completed with only the pre-existing warnings; no new creator function warning appeared. Existing warnings were not modified: https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable and https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable .

## Separate staging pages

staging-creator/creator.html and editor.html use their own dependency-free client fixed to staging, no shared production config and no Admin V3 integration. Session tokens stay only in memory; no password/key/session is stored by the app. Three client transport/identity/replay tests passed; full regression is 85 passed, zero failed. Metadata preflight unchanged (24 descriptions/45 noindex).

Cloud Chrome opened both separate pages and verified the blank-config disabled-login gate and explicit incomplete-test notice. This is NOT authenticated browser acceptance. config.js deliberately has no actual key; provide only the existing public staging key in an isolated deployment. There is no activation on the live portal. UI is a Turkish staging test surface, not nine-language production editor completion.

## Not completed; concrete blockers

- Supabase connector has no Auth-user or Storage-bucket creation tool. Dashboard fallback reached the Supabase sign-in page, with no active dashboard session.
- Two actual synthetic Auth accounts have NOT been created. No password was fabricated or Auth tables written through SQL. Their memberships therefore remain empty, so no actual account can write through this package.
- The private bucket eoh-stage-creator-synthetic has NOT been created, and no Storage policies were added. Existing bucket/schema data were not modified. Follow the supported Storage API/dashboard path; do not substitute direct storage metadata insertion. File upload remains disabled in the staging UI.
- Successful real file upload/download, metadata-link retry after actual upload, real authenticated creator/editor browser chain and physical Safari/mobile remain pending.
- Current file-intent API validates MIME/size metadata; it is not an inspection of file bytes or a complete upload security assessment.
- Writer pages are prepared source and an isolated local preview, not a newly published live portal.

Next: authenticate to the existing staging dashboard without changing security settings; create only the authorized two synthetic test accounts and private bucket through supported administration, bind their exact IDs to the new memberships, and apply bucket-scoped policies before enabling file upload. Then execute real authenticated HTTP/browser acceptance and archive owned test records. No global Auth, TLS, firewall, existing bucket or paid-capacity change is authorized.
