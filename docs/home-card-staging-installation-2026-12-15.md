# P01 home-card installation — 15 December 2026

## Scope and actual installation

The user explicitly authorized only isolated staging new card objects and their scoped permissions. Project listing confirmed `ymxpbkviadypsvahrqwt` / `echoes-response-staging` / ACTIVE_HEALTHY. No query or mutation targeted the Main project's database. Schema preflight confirmed existing synthetic membership columns and no pre-existing card model.

Native apply_migration succeeded: `20261215024459_isolated_home_card_review_publication`. Source: [reviewed SQL proposal](sql/staging-home-cards-proposal.sql), executed with `set local echoes.staging_confirmation='ymxpbkviadypsvahrqwt'` immediately after BEGIN. It created two tables, one private implementation schema/function, one public invoker RPC, one invoker public view, and scoped new-object policies/grants/indexes. No existing membership, bucket, Auth configuration, policy, function, backup, Main/Admin V3 file or Oracle service was changed. The check setting is an acknowledgement; the independent connector project binding was also verified.

## Executed acceptance

[Rollback-only acceptance source](sql/staging-home-cards-acceptance-proposal.sql) actually ran on PostgreSQL after installation with the same transaction-local acknowledgement. It exercised synthetic author/reviewer identities through `SET LOCAL ROLE authenticated` and JWT claim settings. This is database-role acceptance, not a real Auth/browser login.

- Create draft, identical request replay without version change, submit for review.
- Direct table update denial; author approval denial; stale version denial.
- Anonymous unapproved record invisibility and private owner-column denial.
- Independent editor approval and publication; exactly one public card.
- Withdrawal to archived version 5; anonymous visibility disappears.

All fixture operations rolled back. Separate postflight counts: cards **0**, events **0**, temporary memberships **0**. No test identity was created in Auth.

Actual HTTPS calls used only the existing staging publishable key, no user/service token:

| Probe | Actual result |
| --- | --- |
| Anonymous public card projection | 200, empty array after rollback |
| Anonymous private owner column | 401, denied |
| Anonymous mutation RPC | 401, denied |

The catalog fingerprint covering existing relation ACL/RLS flags, policy expressions and function bodies/config/ACLs, excluding the new card objects, was `ec4452bdbcc086e6864530143b9a01a0` before and after. This is evidence for those catalog properties, not a checksum of real data or all service configuration.

Security advisor before/after had the same categories/counts: 24 RLS/no-policy informational findings, one mutable-search-path warning, five existing public-definer warnings and one existing leaked-password-protection warning. No home-card finding appeared. Existing warnings remain untouched, and the project is not represented as globally clean. Reference remediation links: [search path](https://supabase.com/docs/guides/database/database-linter?lint=0011_function_search_path_mutable), [public definers](https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable), [password protection](https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection).

31 local Node checks also passed for card contracts, card transport and existing public-feed/creator/file regression.

## Remaining P01 closure work

Installation approval is fulfilled; no repeat approval is required for this same bounded installation. Workspace deployment config intentionally remains closed until its actual browser acceptance. No Google/password/2FA attempt was started. No new portal deployment or Main merge was performed.

Shared cover/media picker and public-safe derivative, final home reader binding, authenticated browser save/review chain, nine-language editor copy and physical mobile/Safari acceptance are still pending. P01 stays in progress. Text-card SQL and anonymous HTTP results do not prove these remaining capabilities.
