# Echoes Projects P04 — Android staging acceptance, 27 December 2026
Scope: owner-only Site v42; isolated staging. No Main or live writes.
User phone screenshots and readonly persisted-state verification:
- 13:41:58 TRT owner eoh-academy-instructor@example.invalid created synthetic Turkish education/design project Echoes Test Projesi (v1).
- 13:42:16 submitted v2; database confirmed correct owner, submitted, revision 1, no attachments.
- 13:47:00 independent reviewer eoh-academy-admin@example.invalid approved v3; 13:47:14 published v4. Database confirmed published, independent reviewer and publisher (distinct from owner), both correct scoped account, one Turkish text public projection.
- User reported withdrawal success; readonly database confirmed withdrawn v5, revision 1, projection count 0, independent review and publication.
- Prior actual database rollback, anonymous HTTP and 9-language desktop evidence remains in docs/projects-server-acceptance-2026-12-20.md. Do not repeat these gates without a changed or missing requirement.
PASS: Android authenticated text workflow create/submit/approve/publish/withdraw, separation of owner and reviewer, server projection lifecycle.
OPEN / separate gates: actual private P04 file upload/check/download (this run intentionally attachment-free), real malware scanning and safe delivery, actual production public reader/config, real service release. iOS physical test not performed. Earlier rollback evidence covers additional version/role/attachment metadata transitions but is not actual positive file transfer.
No real case or payment, no production data, no Main write.
