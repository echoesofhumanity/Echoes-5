# P06 Digital Citizenship — isolated server acceptance, 2026-12-20
Status: acceptance_pending; closed=false. Source branch integration/commerce-v4124 only. Supersedes local-only P06 acceptance record; history retained.

## Evidence
- 2026-12-20: user approved P06-only isolated free staging installation. Project echoes-response-staging ACTIVE_HEALTHY, Free plan. Exact 27,386-character DDL and 17,003-character rollback acceptance committed at e19e1ebac2795193f79313197b66d0e219a197a0. Migration 20261220193117 isolated_citizenship_profiles_and_private_pdf applied successfully.
- Eight new private tables with RLS and default-deny; anon/auth direct SELECT and authenticated direct INSERT false; public SECURITY INVOKER wrappers to private role-gated functions. Anonymous execute on both RPCs false. No Auth account created or changed.
- Actual PostgreSQL rollback acceptance P06_CITIZENSHIP_ROLLBACK_ACCEPTANCE_OK: anonymous/unassigned account denial despite user_metadata claim, direct role/table denial, draft and returned draft privacy, cross-account denial, consent, optimistic version and exact replay, human approval/rejection, private profile default, explicit limited directory opt-in, suspension/reactivation/withdrawal, member notices and author control, deactivated role denial, PDF reservation and four-slot quota, expired empty release, unfinished or missing file confirmation denied, scoped audit.
- After rollback all eight P06 tables and bucket objects zero. Existing policy fingerprint ef0cd501dff8437dcd32a1541e6e4155 identical; four existing private bucket configurations and four existing objects unchanged. Security advisor 31 before/after identical, no new finding; three unused index INFO in empty P06 schema. No Main/Admin V3/Oracle/paid plan or old policy edits.
- Private PDF-only 512 KiB/file, global 4 nonreleased physical slots, 2 MiB upper bound, max 12 records. Reviewer sees submitted metadata only, owner verification bytes only in draft/returned; no reviewer binary delivery or signed link generation in UI. Client SHA-256 recheck and database metadata/size/mimetype validation do not replace trusted server-side binary scanning. Actual upload not performed.
- Separate nine-language no-code server screen, default source configuration disabled; owner-private Site enabled with same publishable key, tokens memory-only, server identity/response validation, exact request retry, client PDF no overwrite/hash verify mocked. 29/29 Node tests (18 pilot + 11 server).
- Actual Chrome desktop anonymous HTTP 7/7: snapshot 401, private applications/roles/profiles/submissions/documents/events 406. All nine UI translations shown, Arabic RTL, no desktop horizontal overflow, login empty, session and workspace hidden. No real Auth or file upload.
- Owner-private Site v14 deployed successfully at source 71cfdd599c4c8a1b0702be1059ffafcdaca5fec3, custom one owner, no group/external audience. P01–P05 and local P06 prototype retained.

## Open gates
- Common final acceptance with authorized synthetic applicant(s), reviewer and unassigned identity: real Auth sign-in/server role provisioning, actual positive/negative HTTP workflow, actual PDF reserve/no-overwrite upload, owner hash verify/confirm, review metadata, revocation and cleanup. No actual Auth or binary upload yet.
- Trusted server-side binary and malware scan plus authenticated proxy before reviewer binary delivery; uploader signed URL capability and retention/deletion policy need production design/validation, including release of occupied slots and reapplication policy. Pilot one application per actor.
- Positive authenticated browser and real Android/iOS Safari mobile/320/390 layout acceptance still pending. Desktop login and anonymous HTTP verified.
- Preserve existing cinematic Join route, activate only after common final acceptance and explicit Main authorization. Digital community membership is not legal citizenship and never grants P05 volunteer, commerce, governance or protected-case rights.

## Test site
https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site/content-workspace/citizenship/server-editor.html
Anonymous acceptance: /content-workspace/citizenship/anonymous-acceptance.html
Next queued P07: Humanitarian Action / Response. Security findings pre-existing; no scope expansion.
