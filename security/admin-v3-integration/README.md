# Admin V3 central assignment + MFA — isolated package, increment 1

**Not a release, not a production migration, not a completed Admin V3 UI.** Based on the reconciled candidate and its accepted independent MFA implementation. No production, Main, existing Admin V3 path, prior release, or external service changes.

## Agreed operating model

- Super Admin grants and revokes explicitly scoped department-admin assignments. Existing editor/publisher status never implies appointment authority.
- A department administrator initiates a new Salkım or proposes a replacement leader within their department, with title and eligible nominee. Pending and rejected proposals open no access. Only an independent Super Admin may approve/reject; rejection requires a reason. Submitter may withdraw a pending proposal; rejected/withdrawn proposals are final and a corrected request is new.
- Approval atomically creates the new scoped Salkım or replaces its leader; old active leader remains during review, then loses scope upon approval. Revalidate proposer, candidate, current version, department and exact cluster. No self-nomination or self-approval. Replayed identical requests cannot duplicate grants; altered or stale requests fail.
- All external calls require a current identity bound to a live AAL2 session and verified TOTP factor. Fresh department/candidate eligibility is checked server-side. Private internal actor-argument routines are not executable by app roles. Snapshot is limited to authorized departments or the Super Admin. Proposals carry proposer, reviewer, time, decision, version and reason. No client direct table writes.
- The new cluster is a separate pilot resource, not a legacy global volunteer lead flag. No cross-department, commerce, child-protection, or financial rights may be inferred. The department code list is provisional: map the actual catalog and explicitly scoped roles in a subsequent increment, including the Market/Collection and Creator boundaries.
- Scope withdrawal of a candidate removes scoped pilot access. Implement the operational archive/suspension, handoff and individual member workflow before enabling it for real modules. Admin V3 should show scope, proposal queue, prior/next state and decisions without unnecessary personal data.

## Verification — rollback-only

Run both SQL files within one transaction, only on the verified synthetic staging database, never as a production migration:
`BEGIN; [salkim-approval.stage.sql]; [acceptance.ROLLBACK.sql]`

25/25 role, approval, denial, replay, scope, reassignment, withdrawal, revoked role, direct grant and MFA boundary checks passed in PostgreSQL. The test simulates domain actors using existing synthetic accounts; public-path negative AAL1 and unbound AAL2 checks use claims as simulation. No positive real HTTP test for this Salkım flow yet. DDL and synthetic entries rolled back; existing identity and legacy cluster state were unchanged.

The earlier independent MFA phone acceptance confirmed initial setup and a new login at AAL2 on a synthetic test account; no production enrollment was done. Do not merge the isolated test UI or SQL into the public release.

## Remaining integration

1. Adapt the accepted MFA logic to the existing shared-session broker and Admin V3, preserving the one-session design and ensuring server-side enforcement across all direct RPCs/legacy write routes. Keep user choice of recovery procedure and real-account enrollment explicit; no lockout.
2. Integrate Salkım request/review screens into a clone of actual Admin V3, in nine languages with RTL, using the scoped server APIs; connect department panels to proposal submission. Replace or block bypass through old direct/global leader assignment routes before activation, without affecting general volunteer roles.
3. Implement the authoritative scoped department/candidate membership source, permission projection, archive/handoff and safe revocation. Review direct API policies and financial/protected role separation. No real grants yet.
4. Staging real-account acceptance of submission, approval, rejection, access isolation/revocation and mobile UI. Compare existing route regressions and security advisor, preserve rollback. Only then request Main transfer approval.

## Increment 2 — source integration (not activated)
- New isolated entry `content-workspace/shared-session/admin-v3-isolated.html`: existing common-panel routes and broker, a single memory-only Supabase SDK session, accepted enrollment/challenge state machine, server AAL2 probe before the broker exposes an identity. No second password grant, no SDK token passed into panel capabilities. The original entry remains unchanged and no deployment occurred.
- Admin V3 module `admin-v3/assignments/shared.html` is opened inside the existing scoped panel bridge. Department proposal and Super Admin review modes are derived from the scoped snapshot; explicit approval/rejection, reason, withdrawal, previous leader and version are displayed; scoped alias labels only. Nine module languages and RTL direction implemented; the parent shared-session MFA controls remain Turkish pending full localization.
- `shared-admin-mfa.stage.sql` adds a live-session/verified-TOTP probe, scoped Admin V3 projection, and isolates legacy direct leader grant/reassignment and old volunteer cluster creation routes. Direct use of the original private functions is revoked in the tested transaction. The general volunteer work operations and content scope assignment are retained; the latter now requires AAL2 in the proposed protected path.
- 55/55 targeted Node checks (23 prior MFA, 20 existing broker/bridge/delegation/section-scope regressions, 12 new) and 31/31 rollback-only PostgreSQL checks. No persistent SQL installed. Run:
  `{ printf 'begin;\\n'; cat salkim-approval.stage.sql shared-admin-mfa.stage.sql; sed '\$d' acceptance.ROLLBACK.sql; cat shared-admin-mfa.ROLLBACK.sql; } | [verified staging SQL runner]`
- The source package does NOT yet wire the existing public Admin V3 dashboard/login route, seed actual department admins/candidate members, connect approved clusters to legacy volunteer membership/tasks, enable MFA across every other direct admin API, implement archive/handoff, or certify physical browser/live HTTP for the newly combined flow. The old global routes remain unchanged in actual staging/production because the test rolled back. These are activation blockers, not tasks silently declared complete.
