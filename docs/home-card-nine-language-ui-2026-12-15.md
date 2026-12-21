# P01 — nine-language editor and narrow viewport acceptance

## Implemented and published

`content-workspace/i18n.js` provides EN/TR/RU/DE/ES/FR/PT/ZH/AR interface text for the editor and anonymous-reader test surface. It includes static controls, action buttons, draft/review/publication states, preview/export/cover progress, retry/failure and session messages. Shared terminology was copied from the existing commerce translations at generation time; no commerce code/client executes as an editor dependency. Card-specific review/retry/account messages are separately translated. Generic translated failures are used instead of exposing untranslated transport/validation exception text; the screen shows file/dimension limits separately.

UI language is independent from card content language. Switching the UI updates document language/direction, title, labels and already-rendered status messages. It does not rewrite user titles/bodies or content-language selection, initiate login or persist credentials. Arabic sets RTL. The reader similarly separates its interface language from the chosen reading/content language. Language names remain native for discoverability.

The login form uses POST as a defensive fallback and is revealed only after handlers have been installed. It stays hidden if the staging feature is disabled or initialization fails. Existing session, server role, independent review and request/version checks remain unchanged. No database migration, permission change, new Auth account or Google login attempt occurred in this continuation.

## Actual Cloud Chrome observations

The managed preview of the current private build was opened in Cloud Chrome.

- All nine interface selections produced matching document lang, translated heading and direction (Arabic RTL, others LTR).
- The content-language selection stayed `tr` throughout those interface changes; save stayed disabled without an authenticated staging session.
- A synthetic title was entered and previewed in English, then the UI was switched to Arabic. Title and selected content language remained intact; the preview acknowledgement was translated to Arabic.
- `viewport-acceptance.html` used two same-origin editor iframes, 320 and 390 pixels wide. All nine interface languages were selected in each frame using the real controls. For every 320-pixel case, document clientWidth=scrollWidth=305; for every 390-pixel case, both were 375 (15-pixel scrollbar). **18 layout checks, no horizontal document overflow.** Arabic direction remained RTL.

The iframe harness is a layout test, not a phone emulator, physical Android or Safari browser. No authenticated server save/review, real browser file upload or device result is claimed. Session absence is observed in the panel; no account credential was retrieved, invented or reset.

## Local checks and private publication

44 local Node tests passed: translation key/placeholder coverage, language restrictions/no credential persistence, and the prior card/reader/cover/creator/file regressions. The browser observations above are separate from that count. Dictionary completeness does not prove professional linguistic review or every authenticated runtime branch in every language.

Owner-only audience was reconfirmed and preserved (one owner, no external visitors). The existing private Site was updated:

- Source commit: `95106e4418ff1fc15a7feb38839a8819ad1e5027`
- Deployment: `appgdep_6b20bd3eaaec81919b8f0440655ca601`
- Terminal native result: **succeeded**
- URL: https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site/content-workspace/index.html

This verifies deployment, not subsequent owner login. Google/ChatGPT access settings were not changed or tested. Main, Admin V3, Oracle, backups, existing production configuration and the existing Creator/commerce test panels remain unchanged.

P01 remains open for two-account authenticated browser acceptance, physical Android/Safari and full destination navigation. No claim is made that all 38 portal areas are complete. The common nine-language layer is now available for the following content sections after their own workflows are implemented.
