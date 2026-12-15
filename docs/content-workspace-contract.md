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
