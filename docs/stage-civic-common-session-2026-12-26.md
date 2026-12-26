# Echoes 5 — P31–P35 common-session checkpoint
2026-12-26. Isolated test branch only; baseline 4bec0b4b0ce578b08fa4f17571e65c3e7bd9aa5e.
Site source 7a0fd1222c2cfe5f5cac879fda360641a22154a2.

## Recovered existing work
- Existing private Site already contained civic standalone sample, nine locales with Arabic RTL, and disabled separate staging client. Civic sources were absent from the isolated GitHub tree; now recovered without enabling separate login.
- Existing staging database has three civic RPCs: authenticated snapshot and change, public projection for P31/P35 only. Private schema five RLS-enabled tables; anonymous/authenticated users have no direct table SELECT. The installed historical migration `20261221031447 staging_civic_p31_p35_isolation` is preserved **for staging reference only** in docs/sql, not applied again and not added to production migrations. Metadata read checks showed separate P32/P33 member and reviewer and P34 sender and agent assignments, with zero civic records/publications/events/replays. No database changes or role grants.
- P31 Partners and P35 Nexus use independently authorized existing CMS source publication, with consent and permission proof. P32 board/cluster membership and review, P33 meeting plan/draft consent and expiry, and P34 scoped synthetic inbox are protected. Attachments are metadata/hash only; real file delivery, external messaging, binding decisions, actual meeting/recording, and outside services are not enabled.

## New shared session
- Five explicit role-scoped cards; host checks server snapshot for access, projects records/assignments/publications to that section only, removes reviewer identifiers, rejects foreign actor/scope/operation/receipt and checks active frame, path, origin and identity. No tokens in the iframe; embedded panel makes no network request.
- P31/P35 CMS source work remains independently accessible to assigned editor/publisher. Existing separate sample and disabled client are retained.
- 80/80 Node tests passed (73 previous + 7 new). Real browser synthetic P32 member fixture displayed record and submission form, did not show separate login/area switching, and Arabic RTL rendered in a 390px frame. Preview harness removed. Physical Android test and authenticated end-to-end civic mutation still pending. No live service or external file delivery tested.
- Main and existing final integration branch unchanged. Owner-only private release; acceptance remains pending before merge.
- Private Site v38 deployment succeeded: appgdep_6b2fa659a218819194181fe7858a7076. Verified source matches version; custom access still one owner, no groups or external visitors.
