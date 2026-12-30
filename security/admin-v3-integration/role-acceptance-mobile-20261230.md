# Admin V3 — 2026-12-30 mobile role acceptance (stage 2)

Scope: isolated synthetic staging. No production accounts, database, Main, backup, or public-opening release were changed by this acceptance. The reconciled host candidate is `integration/public-admin-v3-reconciled-20261230` at `f3134a24064a0e47e175ba5930f075e645c5b3d8`; this evidence lives only on the staging integration branch.

## Actual Android acceptance and server corroboration

- Temporary Academy department administrator and candidate-pool membership were granted to existing synthetic accounts, both at version 3.
- Department administrator registered MFA; server observed verified TOTP and AAL2. The mobile workspace showed Central appointments only. Academy scope was allowed and Radio scope denied.
- Department administrator proposed TEST — Academy Eğitim Ekibi. Mobile showed pending and withdrawal only; server confirmed independent proposer and eligible candidate, no reviewer, no active cluster, no operational projection and no leader access before approval.
- Super Admin approved from the separate account on the phone. Server independently confirmed reviewer authority, approved leader access for Academy only, and active volunteer-module projection.
- Synthetic leader registered MFA separately; server observed one verified TOTP and an AAL2 session. The leader was neither a Super Admin nor a department administrator; the mobile workspace displayed Salkım ve gönüllüler only.
- Leader opened the volunteer workspace and observed only the assigned TEST — Academy Eğitim Ekibi as active, with no applications. Server confirmed approved state, allowed own cluster, denied Radio scope, active version-1 central and volunteer records, and zero applications, memberships and tasks. This is actual scoped mobile read acceptance, not proof of every possible authorization path.
- Actual mobile task/application mutation was not part of this stage. Prior synthetic rollback-only mutation tests remain separate evidence.

## Guarded synthetic cleanup

A transaction guarded by exact synthetic fixture identity, expected versions, role counts, independent reviewer role, absence of pending proposals and absence of dependent operational records suspended the new test cluster (version 2; volunteer projection archived), revoked the candidate pool and department admin grants (version 4), and checked own access was no longer available. Maintenance-harness reasons are explicit in the audit log.

Post-transaction database counts:
- Active temporary central department admin grants: 0
- Active temporary candidate grants: 0
- Active central test clusters: 0
- Pending proposals: 0
- Active central-to-volunteer projections: 0
- Archived projections: 2
- Retained central role/change audit rows: 10
- Retained proposal records: 3

No account, TOTP factor, prior history, or actual operational content was deleted. No real accounts were used.

## Release gate

Stage-2 role workflow and tested mobile scope accepted. Production MFA enrolment/recovery, enforcement on server/API/legacy paths, production migration and rollout are separate uncompleted gates. Do not impose a blanket production MFA lockout or merge/deploy solely based on this acceptance.
