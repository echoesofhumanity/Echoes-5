# P02 — recovered staging and editor localization acceptance (2026-12-19)

The 15 December preparation document is historical. On the isolated echoes-response-staging project, migration 20261216082821 was present. Metadata inspection confirmed both About tables have RLS enabled, public view is security_invoker/security_barrier, public mutation RPC is invoker, and initial About snapshot/event counts and fixture membership count were zero.

The unchanged repository rollback-only acceptance proposal was executed in staging with the required transaction-local confirmation plus lock/statement timeouts. Result ABOUT_SNAPSHOT_ROLLBACK_ACCEPTANCE_OK. The proposal covers draft creation, identical replay, direct write denial, self-approval denial, submission, anonymous pre-publication and private-column denial, stale version rejection, independent approval, publication, anonymous visibility, withdrawal. After rollback all three counts were 0. No migration rerun or persistent database changes.

The independent About editor now has 44 UI messages per language in EN/TR/RU/DE/ES/FR/PT/ZH/AR, distinct interface and content language controls, RTL direction, localized static and dynamic messages and sign-in labels. Existing 42 fields per language and original dictionaries unchanged. The fieldset legend is retained across content-language switches; reviewer content is literal text with its own language/direction. Source configuration is still disabled; no credentials, new permissions or public provider configured.

Local targeted P02 tests: 13 passed, zero failed (nine existing P02 tests and four new tests). These cover exact baseline equality, publications, literal/atomic bindings, stale responses, transport gates and replay identity, UI dictionaries, parameter substitution, simulated DOM relabeling, and source checks. A Chromium launch was attempted but the executable was missing; no real browser/layout, physical device, authenticated HTTP/browser, anonymous HTTP, or whole-portal regression success is claimed. Human language redaction and shared image/large-file handling remain open. Main/Admin V3, Oracle, Radio/TV, backup, existing permissions and actual data remain untouched. P02 remains acceptance pending; P01's previous open gates remain unchanged.


## Continuation on 2026-12-19 — actual Chrome and read-only API boundary

The earlier unavailable local executable was not rerun. The existing owner-private Site source was opened with the environment's configured trusted CA (TLS verification kept enabled). The previous P02 editor, baseline, contract and writer were copied to the isolated Site; only the Site deployment config enabled About with its existing staging publishable key. Repository default remains disabled. The operator did not sign in or supply a password. No memberships, schema, storage, other app access or production resources were altered.

Actual managed Chrome preview: all nine interface languages had localized titles; Arabic RTL and all other languages LTR; 42 editable fields persisted across all UI languages with unchanged Turkish content-language selection; no desktop horizontal overflow; unauthenticated server save disabled. A synthetic unsaved text edit survived content-language changes and Arabic fields used RTL. This was desktop Cloud Chrome, not physical device/Safari or authenticated acceptance.

Actual anonymous HTTP GET requests (no cookies or session bearer, staging publishable key only) from the preview:

| Control | Observed |
| --- | --- |
| Public view: allowed columns, empty on no published record | HTTP 200 [] |
| Base snapshot table: owner_id | HTTP 401 |
| Private events table: request_id | HTTP 401 |
| Public view: forbidden/nonexistent owner_id | HTTP 400 |
| Public view: draft filter | HTTP 200 [] |

The event check initially used a nonexistent id column and gave HTTP 400, not counted; after metadata confirmed request_id, the corrected five-check run passed. No table data was created or altered. Empty-view HTTP checks do not prove real published-fixture visibility/withdrawal over HTTP. Earlier rollback SQL acceptance remains separate evidence.

The private Site source bcd6f8a2dfd73ee4efc63c2182a971790567de3c deployed successfully; subsequent P03-only addition preserved P02 and the site access was reconfirmed (one allowed user, no groups/external visitors). The current test Site is not the portal. P02 remains acceptance pending: authenticated two-account save/review/publish/withdraw, actual mobile/Safari, shared image handling and published-fixture HTTP acceptance are still open.

