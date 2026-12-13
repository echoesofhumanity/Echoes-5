# Menu fix and populated reader acceptance — 2026-12-13

Scope: integration/commerce-v4124, disposable managed QA copy, isolated synthetic staging only. No Main, Oracle, Admin V3, backup or real-user data modifications.

## Fixed

Root cause: the desktop core.css rule .nav-group span{display:none} hid nested translated link labels. The same breakpoint placed all twenty destinations inline. Replaced the desktop inline navigation override with the existing toggle/menu behavior on all screens; at >=900px the expanded menu uses four columns with bounded height and scrolling. Links, translations and navigation handlers remain intact.

Cloud Chrome screenshot and accessibility snapshot confirmed a readable Arabic desktop dropdown with all twenty links. The 390px Arabic menu also opened and retained all destinations after the fix. Prior 27 language/width checks are recorded separately; they were not all repeated after this small desktop-only CSS replacement.

## Real staging/browser checks

- Reused only reserved EN/AR synthetic fixtures after ID/title/archived-state guards. No new or real-user rows.
- Actual staging reader displayed EN and AR published cards. Opened each Read story control and observed their respective body text.
- Changed EN synthetic title to SYNTHETIC HTTP ACCEPTANCE EN EDITED through the database owner test path, refreshed the actual reader and observed the edited title. Reloaded page and observed it again. This is reader acceptance, not an authenticated CMS-editor workflow.
- Archived both exact fixtures without deletion and restored the original EN synthetic title. SQL confirmed no reserved published fixtures; browser real refresh showed the EN and AR empty-state messages, with cards removed.
- Privacy dialog: optional external visuals unchecked, saved, reopened and still unchecked; reload/reopen also showed unchecked. Existing page/content remained available. No real cart/wallet records were opened or modified; their preservation remains covered by prior synthetic regression.
- A wide iframe exceeded the outer browser viewport during some actions; switching the QA frame to 390px resolved control targeting. This was a QA viewport issue, not a portal defect.
- Full local regression after CSS change: 82 passed, zero failed.

## Still outside this acceptance

Physical devices, Safari/WebKit, full-portal navigation targets, authenticated editor approval/upload, live publication, and whole-commerce browser flows remain unverified here. No actual key or QA bootstrap is committed; portal reader stays unactivated outside the isolated QA copy. Existing three HTTP fixtures remain archived.

The prior desktop readability finding is resolved by this change within the tested EN/AR reader and AR desktop/mobile navigation scope.
