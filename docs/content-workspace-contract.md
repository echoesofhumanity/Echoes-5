# P01 — common content workspace, first implementation

Inventory: [38-area inventory](portal-no-code-content-inventory-2026-12-15.md). Exact per-area closure status: [progress ledger](portal-completion-progress.json).

## Implemented in the integration branch

`content-workspace/index.html` is an isolated Turkish synthetic authoring surface. It prepares a home card without editing code: title, description, language (nine choices), existing portal destination, order, literal-text preview, Arabic direction, downloadable draft. Editing invalidates the previous preview/export. No draft persists silently and no network/auth request occurs. The export explicitly identifies itself as synthetic draft data, not a publication receipt. TV destination is not offered because the newer Main TV page has not been merged into this branch.

`cards.js` defines a reusable whitelist projection and renderer. Public projection excludes non-published/other-language records, private metadata, duplicates and oversized result sets. This client filter is NOT server authorization. Server publication decisions and private-field isolation remain mandatory independently.

Existing creator file transfer and review mechanisms are reused conceptually; their code and Admin V3 are unchanged. Existing home cards remain unchanged. No new deployment was made. This is source-level groundwork, not a newly completed portal CMS or real-device acceptance.

## Required before P01 closure

1. Bind cards to the existing isolated reviewer/publisher workflow using a separately scoped content model. Do not encode metadata in free-text body or modify the installed Stories schema blindly.
2. Provide a shared media picker backed by verified private uploads and explicit public derivatives. No typed file paths, arbitrary external images or private signed URL leakage into public projection.
3. Enforce section permissions, independent human review, expected-version/replay handling and withdrawal on the server. UI roles are not permission enforcement.
4. Configure an anonymous, read-only card projection; prove draft/withdrawn/private denial before attaching the reader to `index.html`.
5. Test real save/reload, file retry, two-account approval, publication and withdrawal, stale-language responses, mobile accessibility and nine-language editor messages. Current editor copy is Turkish only; choosing a content language does not translate the editor.

Changes to installed database permissions/security configuration remain outside current authorization. Prepare the implementation and reviewable migration separately; do not apply changes to staging security or production by inference. No Google login attempt is required for this local work.

## Verification

26 Node checks passed: five new contract/isolation checks plus existing public-feed and staging creator/file regression. These are local checks; no live publication or physical-device result is claimed.

## Prepared continuation — server boundary (not installed)

The client now has opt-in card listing and versioned/idempotent mutations, using the same memory-only staging session transport. `server-workspace.js` prepares create/edit → submit → return/approve → publish → withdraw controls and server acknowledgements. UI visibility is not authorization. Only the proposed server checks are authoritative. The deployment config remains `enabled:false` and blank key: no new login/network attempt occurs on page load. Existing staging Creator pages never opt into this feature.

Reviewable SQL: [new-object proposal](sql/staging-home-cards-proposal.sql) and [rollback-only acceptance](sql/staging-home-cards-acceptance-proposal.sql). These are proposals, not generated/applied migrations. They add two staging-only tables, a private implementation schema, one public mutation wrapper, a read-only public projection and new-object-scoped permissions. They reuse existing synthetic memberships without changing them; all direct card writes are denied; independent approval/publishing, version checks, replay fingerprint and previous-record history are included. Withdrawal archives, never deletes. Anonymous reads exclude owner/reviewer/history fields. The anonymous invoker view uses only granted columns; the base RLS policy enforces the synthetic flag. Project binding must be independently checked at installation: a custom SQL acknowledgement is not proof of project identity.

**Authorization boundary:** user instructions forbid security configuration changes. The proposed *new objects* need scoped RLS/GRANT definitions, so installation is held pending explicit permission for only these new objects. No existing RLS, Auth, Storage policy, membership, global setting or API schema will be changed. Main/Oracle/Admin V3/backups remain excluded. No request for account passwords or Google verification codes is needed for this package.

**Still not delivered:** actual PostgreSQL execution of this proposal; real authenticated browser save/review/publication; shared cover picker/public media derivative; public home reader attachment; full nine-language editor UI and real mobile/Safari acceptance. The proposal currently publishes text cards only. It cannot close P01 or justify opening the following section yet. Source-level transport tests do not prove installed server authorization.

**Latest local verification:** 31 tests passed (card contract, new opt-in card client, existing public feed and creator/file regression). SQL acceptance is prepared but NOT executed. Deployment and Main publication remain absent.

Reference documentation reviewed: https://supabase.com/changelog.md, https://supabase.com/docs/guides/database/postgres/row-level-security and https://supabase.com/docs/guides/database/functions .

## Installation update (supersedes the pending-installation statements above)

The user subsequently granted the bounded new-object permission. The package was installed and its rollback-only PostgreSQL acceptance executed successfully; see [installation evidence and remaining limits](home-card-staging-installation-2026-12-15.md). No repeat authorization for that same installation is needed. P01 remains open for media, reader and browser acceptance.

## Persistent cover/private deployment update

[Cover installation and actual Chrome observations](home-card-cover-installation-and-browser-2026-12-15.md) supersede the local-preview-only cover status. Bounded 128 KiB PNG derivatives can now be saved on own staging drafts and published/withdrawn with the reviewed card. The existing owner-only test Site was updated successfully. P01 remains open for authenticated browser, full editor-language, device and destination acceptance.

## Nine-language UI update

The editor/reader UI and dynamic status messages now have an independent nine-language layer. All nine desktop UI selections and 18 narrow Chrome iframe layouts were observed; see [evidence and limits](home-card-nine-language-ui-2026-12-15.md). The two-account authenticated flow, physical devices and full portal destinations remain open.
