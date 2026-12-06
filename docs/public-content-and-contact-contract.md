# Public content and contact release boundary

Integration branch only. No production database, server, security, Admin V3, Oracle or backup changes were performed.

## Public reader

`stories.html` loads `assets/js/portal-feed.js` and includes a hidden story host. It becomes visible only after a successful response from an explicitly supplied `window.EchoesPublicContentClient`. It does not reuse `window.db`, an admin login or the shared Supabase configuration.

The provider must support the read-only query interface used by `EchoesPortalFeed.load`: `from('public_content_items').select(fields).eq(...).order(...).limit(50)`. `public_content_items` is a required dedicated public projection contract; this change does not create it or claim it exists. Existing Admin V3 writes remain on its existing base content model.

Before providing the live client, separately verify:

- Only reviewed published reader content can be returned anonymously. Draft/review/archived content must be denied by the server, not just the browser filter.
- Only the reader columns are exposed. Excluding private fields in the frontend is not a database permission control; the public projection/grants must enforce the boundary independently.
- The reader provider is independent from privileged sessions, does not receive service credentials and cannot mutate content.
- Actual publish, edit, withdrawal, language switch, missing translation, provider error and out-of-order response behavior pass in authorized isolated staging.
- The provider signals `echoes:public-content-ready` once initialized and after invalidation. Without invalidation, page refresh is necessary; no realtime publication claim is made.

The renderer uses text nodes, not content HTML. This deliberately does not promise rich HTML rendering, media playback, protected downloads or legal/editorial clearance. Those are separate content capabilities.

## Contact

The current public action is **Prepare Message**. It now produces a local draft containing all five fields and supports user-triggered clipboard copy. No endpoint, mail provider, database write, delivery receipt or real support inbox is invented. Draft preparation is not successful delivery.

The form uses POST as a fallback boundary, but its fieldset is disabled until the local submission interceptor is installed. Submission is then prevented before validation/preparation. No form values are sent via GET or written by this code into browser storage. Copying is an explicit user action; its success is shown only after clipboard write resolves. Copy failure keeps the text selectable. Browser-controlled autofill/history/clipboard retention are not a portal delivery guarantee.

A genuine contact service still requires an approved recipient, server validation, abuse controls, access/retention decisions and trustworthy delivery/error acknowledgement. That service must be tested separately with synthetic data before any real visitor messages are accepted. Until then, the page must retain its no-delivery notice.

## Verified in this change

Seven local checks cover publication and field filtering, invalid data, exact query limits, error handling, literal HTML rendering, no-GET/no-script contact defaults and a late response from an earlier language. Cloud Chrome acceptance used local fixtures only. Physical mobile and Safari acceptance remain unverified.
