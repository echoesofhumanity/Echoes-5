# P31/P35 specialized publication gate — APPLIED AND VERIFIED
27 December 2026; user approved isolated staging migration. Production/Main untouched.

- Permanent Supabase staging migration: `20261227132055_stage_civic_specialized_publication_gate_20261227`. Applied successfully; migration list confirms entry.
- Prior guarded SQL: `docs/sql/stage-civic-publication-gate-2026-12-27-PENDING.sql` is the historical prepared migration, **already applied: do not rerun**. Two private function definitions changed; no tables, stored content, role grants, or storage policies changed. Post-apply hashes: change `9e81dfc43cf9d39fe4cb244e04371bb1`, read_public `a3552b33e10b5d04edcf1d44816a1c3a`.
- Direct post-apply server test, no patch DDL in test: rollback_only=true, generic_bypass=[], record_workflows=P32-P34 pass, specialized_publication=P31 P35 pass. P31/P35 generic publish/read denied before consent and after dedicated withdrawal; dedicated pathway continues to work; anonymous generic reader denied. P32–P34 positive and negative role, replay, stale version and consent tests passed.
- Fixture roles=0, assignments=0, items=0 after test rollback; generic P31/P35 published records=0; public staging buckets=0.
- Candidate source: sections.js and shared/server-ui.js; regression test in identity-common-acceptance.test.cjs. Local mocked Node transport suite 115/115 pass, 0 failed. No extra manual Android or real Auth test asserted.
- Owner-only Site v44, successful deployment, source commit `11d8fd6d1d08b0162bb4f386f1572b106adee5c4`; private audience unchanged (custom, one allowed user). v43 remains prior deployment. Candidate branch client fixes recorded in `d672059ea7ae07b44e45949ab983aae548844864`.
- Main comparison with saved baseline `82bf6342f65b5720b8c38482a56e1e5a9c298310`: identical, ahead 0, behind 0.
- Current Supabase security advisor: 33 INFO (RLS enabled/no policy, private deny-by-default tables), 1 WARN (Auth leaked password protection not enabled; previously deferred due to plan/cost). No ERROR in advisor result. Remaining WARN is separate launch-risk decision, not a regression or claim of exhaustive security.
- P31/P35 specific generic publication bypass: **closed in isolated staging, not an assertion of production release acceptance.**
- No external delivery, financial activity, or real case action. No user phone retest required for this patch.

Next: complete remaining high-risk read-only gates and cleanup inventory, consolidate unresolved launch items rather than repeat manual author/reviewer lifecycles.
