# Isolated Cloud Chrome browser acceptance — 2026-12-13

Scope: Stories public-content reader only; integration source d5a10b3 plus a disposable QA copy of the unchanged page/assets. Managed sites-preview was used, not GitHub Pages/Main. No database writes or configuration changes in this browser run.

## Verified in real Cloud Chrome

- Actual staging reader (existing publishable key, synthetic-only project) rendered a successful empty content state.
- Nine languages: EN/TR/RU/DE/ES/FR/PT/ZH/AR rendered translated public-feed headings and empty-state messages through the real reader. Waited for both document language and completed matching feed language.
- Deliberately simulated transport failure produced the visible error and Retry control. Retrying while the simulated failure remained showed an error again. Restoring actual staging transport returned to the successful empty state.
- 320px iframe: all nine languages completed; document clientWidth=scrollWidth=305px (15px scrollbar), no document horizontal overflow.
- 390px iframe: all nine languages completed; document clientWidth=scrollWidth=375px, no document horizontal overflow.
- AR had document dir=rtl; screenshot inspection confirmed readable Arabic hero and mobile header. Mobile navigation opened with translated destinations.
- AR persisted after reload (document language/direction and real feed confirmed).

## Limits and unresolved observations

- These are iframe responsive checks in Cloud Chrome, not physical-device or Safari/WebKit certification.
- At 1440px, AR measurement showed clientWidth=scrollWidth=1425px; the wide-frame interaction attempt timed out and was not counted. A corrected 1280px frame subsequently completed all nine languages: clientWidth=scrollWidth=1265px for each. Thus nine-language empty-state/direction/no-overflow checks passed at 320/390/1280px.
- Desktop screenshot showed navigation items visually very faint/compact; DOM text inspection confirmed all 20 Arabic link labels exist. Desktop navigation visibility/readability needs focused review before visual release acceptance; no CSS fix was made in this test-only run.
- First rapid-language observations raced with asynchronous page translation; the completed feed language was subsequently awaited. Browser-title samples sometimes preceded translation completion; full final-title acceptance was not completed.
- Only empty server content was tested here because all three synthetic fixtures remained archived. Populated article rendering, expansion, and publication/withdrawal inside the browser remain pending (SQL/API acceptance previously passed).
- QA controls initially overlapped the language menu. The disposable QA overlay was moved; the completed narrow-screen checks used that corrected test setup. This was not a portal change.
- Ordinary clicks enabled the existing soundtrack control. That behavior was observed, not evaluated as a new audio-policy requirement.
- No whole-portal, commerce, editor/upload, or full navigation-target acceptance is implied. The QA copy intentionally included Stories dependencies only; destination pages were not followed.
- No Main merge, live publication, paid service, backup operation, real-user record access, security or Oracle/Admin V3 change occurred. No publishable key was committed.

Overall: Stories real-reader empty/error/recovery and nine-language 320/390/1280px responsive checks passed within the scope above; full browser release acceptance remains incomplete.
