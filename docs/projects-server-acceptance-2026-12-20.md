# P04 Projects — server staging acceptance, 2026-12-20

Supersedes the disconnected status recorded on 2026-12-19; preserve that historic handoff.
Scope: Echoes-5 integration/commerce-v4124 only; approved P04-only staging migration, not production.

## Verified
- 2026-12-20: prior disconnected status superseded. Exact reviewed 27,307-character SQL applied as 20261220082843 isolated_projects_revision_and_private_files to echoes-response-staging (ymxpbkviadypsvahrqwt, Free). Seven new tables RLS ON; private P04 bucket; no existing policy or bucket changes.
- Executed source-controlled docs/sql/staging-projects-acceptance.sql at 4219814c9b03953aee07087746818bc18bfb56be: P04_PROJECTS_ROLLBACK_ACCEPTANCE_OK. Actual DB role/ownership, idempotent retry, stale edit denial, private review, attachment reservation/expiration/release, independent approval, replacement/archive/withdrawal and public projection checks passed. Rollback all P04 counts zero, existing creator members 2 and existing objects 4 unchanged.
- Security advisor categories unchanged before/after; 3 new unused-index INFO on empty P04 tables retained. Private bucket restricts PNG/JPEG/WebP/PDF/MP4, 10 MiB each, 30 MiB per revision, 10 nonreleased slots, 60 MiB declared and 100 MiB physical bound. No public media delivery.
- P04-specific server client + separate 9-language no-code editor with opt-in public text provider. GitHub default provider remains disabled; no credentials in source, token in memory only, verified membership and exact receipt, private no-overwrite upload + download SHA256 check. 19/19 local tests pass, including mocked HTTP/transfer.
- Actual Chrome local-preview to staging anonymous HTTP acceptance 8/8: public/draft-filter 200 empty, four private resources 401, unavailable owner column 400, nine-language provider fallback. Actual desktop Chrome nine UI languages including Arabic RTL, no horizontal overflow, unauthenticated editor hidden and credentials empty. No login or actual file transfer.
- Private Site v10 publication succeeded, source e196c33e1e3be42e961cb9491afb4e573ac4457d; audience reconfirmed custom one owner, zero groups/external. P04 server UI and anonymous checks available; no change to live portal.

Private acceptance Site: https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site
Server editor: /content-workspace/projects/server-editor.html
Readonly anonymous QA: /content-workspace/projects/anonymous-acceptance.html
No actual user credentials were requested, created, entered or persisted. No real data, real file uploads, public media delivery or paid plan. Existing staging resources unchanged. Main, Oracle, radio, TV and Admin V3 untouched.

## Open acceptance gates
- Common final acceptance: two real authorized synthetic Auth accounts (owner/reviewer); actual positive login, private file upload/verify/download, save/submit/return/independent approve/publish/read, replacement/archive/withdrawal, unauthorized/retry tests and cleanup. No actual account or upload yet.
- Actual server editor mobile Android and iOS Safari viewport and interaction tests (local synthetic editor's Chrome 320/390 checks done earlier).
- Safe attachment content/scanning/authorized public delivery and large video/library path remain unverified; public reader deliberately text-only. Verify full cinematic Projects integration with actual published records before enabling provider on live portal.
- Do not merge Main or claim closure before common final acceptance and explicit authorization.
Status: acceptance_pending; closed=false.
Next queued package P05 Volunteers and clusters, after P04 evidence committed; common real-account acceptance is a separate controlled step.
