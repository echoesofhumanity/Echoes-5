# Creator/editor staging boundary and proposed next package — 2026-12-13

Status: read-only inspection completed; writer/upload setup NOT applied.

## Evidence

Source integration/commerce-v4124:
- creator-portal.html and creator-editor.html both load assets/js/supabase-config.js.
- That shared configuration targets production project nlawhidxubnmoxtcxbiq, not isolated staging. Neither page was opened for login, upload or submission testing.
- Creator source has submission/file metadata writes, private download, revision and retry handling. Editor source checks membership and calls creator_editor_decide_v1; its UI explicitly says publishing is disabled.
- There is no implemented bridge from approved creator submissions to the new public content projection in the inspected source.

Read-only system metadata in staging ymxpbkviadypsvahrqwt:
- content_items and public_content_items exist.
- creator_submissions, creator_submission_files, creator_review_events, creator_editor_members and creator_revision_history are absent in public.
- creator_editor_decide_v1 and creator_submit_revision_v1 are absent in public.
- No table-level anon/authenticated grants on content_items. Existing narrow anon column reader access was tested previously.
- No auth users, private uploaded files or application rows were queried.

## Concrete proposed implementation boundary (requires separate authorization)

Only project ymxpbkviadypsvahrqwt; no existing shared configuration or Admin V3 change.

1. Prepare separate staging-only creator/editor entry pages. Fixed staging binding; do not reuse production global db/session. Display synthetic-only notice and refuse non-staging endpoints.
2. Install five new staging-prefixed tables for submissions, file metadata, editor membership, review events and revision history. Explicit guards refuse existing-name collisions, with no replacement/drop or existing-policy edits.
3. Install three staging-prefixed RPCs: editor decision, creator revision and reviewed publication/withdrawal. Validate authenticated identity and server-controlled editor membership; deny self-approval. Require expected status/version and idempotency key. Keep draft -> review -> approved -> published separate; approval is not itself publication.
4. New-object permissions only: creators may access their own synthetic submissions; designated synthetic editors may review; anonymous visitors receive no submission, editor-note or file access. No broad direct write grant on public.content_items. Any publication bridge must be limited to synthetic content and approved editor operations, with explicit reference linkage and duplicate protection.
5. Create one NEW PRIVATE staging-only test bucket (no public URLs). Use non-overwriting UUID paths, file-type/size validation, owner/editor access, durable upload state and recoverable retry. No changes to existing buckets or retention; no deletion of files/records for cleanup.
6. Use two clearly synthetic test identities (creator/editor) only if authorized; do not repurpose real users, grant existing people access, change passwords, disable email controls or alter global Auth settings. Account provisioning that cannot work within free existing settings stays blocked and reported.
7. Acceptance: unauthorized role denial, own-record isolation, invalid/oversize upload rejection, successful small synthetic upload/download, upload-success/metadata-failure recovery, review/revision, stale update and duplicate publication denial, published reader visibility and withdrawal. Archive exact owned fixtures without deletion. Browser authentication/upload counts as unverified until actually completed.

This is an implementation specification, not executable SQL or proof that secure writer access exists. Before applying remote DDL, inspect targets and review generated SQL/grants; no security-definer shortcut to bypass authorization.

## Authorization needed and limits

Earlier approval covered only two reader objects and three synthetic content rows; it did not authorize writer memberships, Auth test identities, a private storage bucket or their new access policies. Therefore none of these new operations were attempted. A single approval of the bounded package above is needed before implementing/applying those new access surfaces.

Preserve: Main, production project, Oracle, Admin V3, existing backups, existing user records, existing security configuration; zero paid service and no real-money activation. Changes to global Auth, firewall, TLS, existing policies or paid capacity are excluded. If required, stop that dependent step and report it.

Current outcome: reader browser tests do not prove the creator/editor publishing workflow. This missing staging writer infrastructure is the next release blocker.
