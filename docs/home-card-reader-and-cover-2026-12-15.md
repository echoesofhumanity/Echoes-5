# P01 continuation — anonymous reader and local cover preparation

## Implemented source, integration branch only

`index.html` now includes a dormant home-card host and the card contract/reader scripts. Existing home sections remain intact. No public provider or key is instantiated by this change, so ordinary portal loading sends no new request. A separately configured isolated staging deployment can supply `window.EchoesHomeCardPublicProvider = EchoesHomeCardReader.create({publishableKey})` and signal `echoes:home-cards-ready`. Never use an admin session or the shared production client for this provider.

The reader uses the already installed `eoh_stage_public_home_cards` projection, fixed staging origin, exact public columns, published/language predicates, bounded size and stable position/ID order. Redirects and cookies are excluded; no Authorization header is sent. Unknown/private fields, wrong languages, non-published statuses and malformed responses fail closed. Previous content is cleared before each fetch; late earlier-language responses cannot overwrite the current view. Empty/unconfigured hosts stay hidden, while failures show a translated status/retry (nine languages). This is refresh/event-driven, not realtime or an already activated production reader. It adds a managed-card area; it does not replace all legacy static home cards.

`content-workspace/cover.js` adds a mobile file picker for PNG/JPEG/WebP, 10 MiB input cap, decoded dimension/pixel limits, resizing to fit 1200×675, fresh canvas PNG encoding and 512 KiB output cap. Local blob URLs are revoked on replacement/page exit; stale async selections are discarded. SVG is not accepted. Input dimensions are checked *after* browser decode; this is not a server byte scanner or a guaranteed pre-decode memory bound. Tests use a mocked decoder/canvas; real image/browser behavior remains pending.

The cover is explicitly **local preview only**: it is not uploaded, linked to a saved card, exported as a persisted media record or sent to public Storage. Selecting/preparing a cover must not be mistaken for successful server media publication. Existing private Creator files remain private. No Storage bucket/policy change, additional migration, Auth login attempt or deployment occurred in this continuation.

## Verification and remaining work

38 local Node tests passed: seven new reader/cover checks plus the existing 31 contract/transport/feed/file checks. Covered anonymous query isolation, private-field rejection, type/size/pixel rejection, PNG transformation/resource closure, late language races and empty/error/retry states. No new real browser, physical Android or Safari acceptance is claimed.

P01 remains open: persist sanitized covers and their approved public derivatives, configure the isolated public provider, complete real authenticated browser publication/withdrawal, and finish nine-language editor/physical-device acceptance. The prior SQL/HTTP installation evidence remains valid: [installation report](home-card-staging-installation-2026-12-15.md). Main/Admin V3/Oracle/backups and existing security rules are unchanged.
