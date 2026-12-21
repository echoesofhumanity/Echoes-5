# Package C — Academy P10–P15 isolated source preparation

Status: **source and read-only preview prepared; PostgreSQL migration and authenticated acceptance pending explicit staging authorization.** No Main, Admin V3, Oracle, existing Academy portal source, real user/learner record, existing shared schema/bucket or paid service changed.

## Reuse
- Read actual integration Academy program/campus/Learning Lab/catalog/media/permission/live-boundary code and inventory; existing course catalogs, original readings and cinematic viewer remain unchanged.
- Inspected staging schema metadata only. Existing P36–P38 shared P10 public published catalog and restricted P11/P12 ready editorial records already provide author/reviewer separation, rights and bounded private media admission. Added Academy workflow references to **approved record ID + exact version**, not a second upload store or another CMS. Removed/revised/withdrawn content fails closed; approved replacements can be rebound. No storage path, binary URL or answer-key exposure to students.
- Source disabled by default. Explicit read-only illustrative sample enables four role-specific views without credentials, real data, network or writes; actual client supports memory-only signed-in synthetic roles and exact retry IDs.

## Scope
- P10: catalog version, program start date, weeks, teacher, capacity, prerequisites, draft/save/open/close/archive, independent application approval/withdrawal. Pilot 2 active classes, ≤12 learners/class.
- P11: approved written content/PDF metadata linked to program/week/language, using shared editorial tool. No binary download; full rich-text authoring beyond existing shared text remains pending.
- P12: approved video/audio/VTT/transcript metadata and duration, exact asset-type checks, restricted access to active/completed learners; actual playback, SRT conversion, long media upload and transcoding remain external delivery work. 
- P13: instructor-only answer key, learner submission in text, instructor feedback/return/revision/grade, progress counts, manual result completion. Minimum 70 on each assessed item to complete; this threshold is a synthetic default for review, not a finalized Academy grading policy. Student attachment uploads, production LMS integration and real learner identities remain pending.
- P14: 16 scheduled hours/month UTC, nonoverlapping instructor schedule, cancel/end, explicit synthetic recording consent, restricted approved recording metadata and removal. No room creation, live stream, video playback or capture; retain current external provider boundary.
- P15: completed result and independent registrar generate a random-code **TEST** certificate record, revoke and verify status without learner name, ID, program or grades. No real signed PDF/certificate template or accreditation claim.
- 10 new isolated private default-deny RLS tables and 3 explicitly granted public invoker RPCs prepared; private definer entrypoints check synthetic roles and scopes. 25 versioned/replay-checked operation types; capped fixture sizes; no new storage bucket or policies; shared storage untouched. SQL migration and rollback acceptance saved but not executed.
- 16/16 new Node tests, 33/33 shared subsystem regression tests passed. Actual Chrome disconnected preview: nine localized headings, Arabic RTL, no horizontal overflow at observed viewport, no sign-in or enabled mutation; four sample role modes; instructor-only sample rubric, absent in student DOM; student submission and registrar certificate buttons disabled. Physical device/Safari and actual HTTP/SQL not yet tested.
- Private Site preview is owner-only. A different deployment may enable only its publishable staging key after the migration and anonymous checks are actually verified; GitHub integration configuration must remain disabled.

## Single next server step
Explicit approval for this package only: baseline project status, old table/policy/bucket/account counts and security advisors; apply exactly reviewed SQL; rollback acceptance with fake role UUIDs and shared editorial RPC fixtures; verify zero new rows, unchanged shared state and old bucket/objects/Auth policies; anonymous HTTP gate; deploy owner-only enabled gated screen if tests pass. SQL acceptance has not run on PostgreSQL yet.
Consolidated final: actual synthetic authenticated browser roles; real devices; common private binary file delivery/scanning; full existing campus/Lab/Creator route adapter and integrated UI; template/assessment policy review. No main or production writes.

Site version 18 owner-only deployment successful: source 2daaabfe822e40a70e62d98c1342052ed347f25a, 1 owner, no editors/groups/external visitors.
