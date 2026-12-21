# Staging private file transfer implementation — 2026-12-13

Scope: integration/commerce-v4124; existing isolated project ymxpbkviadypsvahrqwt and private eoh-stage-creator-synthetic bucket. No remote DDL, existing policy changes, production/Main/Admin V3/Oracle/backups or real-money operations in this implementation step.

## Implemented

The separate staging client now lists server file intents, validates allowed MIME/10 MiB size/path/owner, reserves an intent using a request ID, and uses only authenticated requests to the fixed staging Storage endpoint. No public/signed URL, upsert, file deletion or credential persistence.

Before upload/retry it attempts a private download of the SAME intent path. Only a specific missing-object response permits POST. Permission/network errors cannot be treated as missing objects. Upload POST has x-upsert=false. After POST (including an uncertain/lost response), downloads the object and compares its length and SHA-256 with the selected file before invoking confirm_file. A confirmation-link outage can be retried against the existing intent and bytes with the same request identity, without another successful upload. Existing differing bytes are rejected, never overwritten.

UI adds a separate file area per submission, actual private download, file selection, and a deterministic small synthetic TXT upload button. Creators may upload only while submitted/revision_requested; archived rows retain read/download controls. Independent editors can inspect file metadata and request private downloads subject to server policies. Existing text review/publication behavior remains.

This is whole-file retry/reconciliation, not ranged/chunk upload resumption. Intent records currently retain MIME/size/path, not the original source-file hash. The byte comparison verifies the currently selected file against an existing server object; it does not establish an original hash for a missing object across browser sessions. File-type metadata validation is not malware scanning or server byte inspection.

## Actually verified so far

90 local test results passed, zero failed (prior 85 plus 5 new file cases). New controlled-transport cases cover: successful server upload with lost response -> one POST; confirmation-link outage -> one upload and same confirmation request on retry; same-size differing server bytes -> denied confirmation and no overwrite; permission denial -> no upload; invalid empty/oversize/MIME/path -> denied before Storage transport. These are local tests, NOT actual authenticated Storage success.

Syntax checks passed. Prepared a disposable managed QA copy with the existing publishable staging key only outside the repository. Local QA transport controls can deliberately lose one real successful upload response or pause one confirmation request, without changing server/network/security settings. No real key or QA fault control is committed.

## Pending actual acceptance

The new browser code must be loaded to expose the file controls; sessions are intentionally memory-only, so loading this version requires the synthetic creator to sign in again. No password/session is extracted from old tabs or logged. Real upload/download, actual lost-response reconciliation, actual confirmation-link recovery and independent-editor file access remain unverified until their UI/server evidence is recorded. Previously verified authenticated TEXT workflow remains a distinct completed test.

The shared portal and original creator/editor pages are untouched. Repository config.js stays blank; this is not live portal publication or whole-portal/Safari/physical-device acceptance.
