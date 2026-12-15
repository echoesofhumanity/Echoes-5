# P01 — persistent PNG cover and private test publication

## Actual staging changes

Migration `20261215035131_isolated_home_card_png_cover` succeeded on `ymxpbkviadypsvahrqwt`. [SQL](sql/staging-home-card-covers.sql) extends only the newly authorized home-card objects. It adds optional `cover_png` to the card model and its public projection, a bounded PNG-structure helper and a scoped invoker cover RPC delegating to the private implementation. It does not change any existing Creator/Storage/Auth/global security policy, Main, Admin V3, Oracle or backup.

A creator can attach/remove a cover only on their own draft with matching version and request ID. Independent approval and publication use the existing installed card workflow; changing a published cover is denied by the draft-only gate. Withdrawal removes the whole card including its cover from anonymous projection. Previous records remain in the private event ledger. The original private file is never copied from a protected bucket or turned into a public signed URL.

For this bounded staging implementation the prepared derivative is stored inline in the card row, not in a new public Storage bucket. Client transformation emits PNG, maximum 1200×675 and **128 KiB**, from PNG/JPEG/WebP inputs. Server checks bounded canonical base64, PNG signature/IHDR, width/height and IEND. This is structural validation, not a full PNG decoder/CRC scanner, malware assessment or server stripping of metadata. The normal client freshly re-encodes the canvas; raw originals are not sent by that path. This small-cover implementation must not be presented as the general large-file upload solution for Academy/Radio/TV.

## Executed acceptance

[Rollback-only cover SQL](sql/staging-home-card-covers-acceptance.sql) ran successfully and returned `CARD_COVER_ROLLBACK_ACCEPTANCE_OK`. A CRC-verified generated 1×1 synthetic PNG was used. It covered the existing text-card chain plus cover persistence, identical replay without duplicate version increment, invalid cover rejection, exact public cover on publication and invisibility after withdrawal. All temporary cards, events and fixture memberships were separately confirmed zero following rollback.

41 local Node tests passed across card contracts, public reader, cover preparation/transport and existing creator/file/public-content regression. Structural image acceptance and browser canvas conversion are distinct; the Node canvas/decoder tests use mocks.

The security advisor retains its prior category counts (24 informational RLS/no-policy, one mutable-search-path warning, five legacy public-definer warnings and one password-protection warning). No new home-card/cover finding appeared; the pre-existing findings remain untouched. See [prior advisor links](home-card-staging-installation-2026-12-15.md).

## Actual Cloud Chrome observations

The supported Sites preview successfully served the private build to Cloud Chrome. Unlike the earlier refused local previews, the current managed preview route opened successfully. This is not a new durable URL for the user.

Observed through the real UI:

- Workspace rendered with staging-only notices and disabled server save before authentication.
- Arabic title/body and language selection rendered a preview with `dir=rtl`.
- Changing the title cleared the prior preview and disabled stale draft export.
- Anonymous reader opened; selecting Arabic changed the document to `lang=ar`, `dir=rtl`.

No Google/ChatGPT login attempt was started. No two-account authenticated browser save, actual browser file-picker conversion/upload, physical phone or Safari acceptance is claimed. These remain explicit P01 acceptance items.

## Private deployment verified

The existing Site was confirmed owner-only: custom access, one owner, zero other users/editors/groups/external visitors. Its audience was preserved.

- Project: `appgprj_6b1ed5c7d9f48191b6d7b6f7047e2175`
- Source: `0c7519b95c272042e3a4c165aae931e27105cacf`
- Deployment: `appgdep_6b20ba74668c81918e181ef3fad7657e`
- Native terminal result: **succeeded**
- URL: https://echoes-creator-staging-acceptance.lively-scarf-5252.chatgpt.site
- Workspace: `/content-workspace/index.html`
- Anonymous reader: `/content-workspace/reader.html`

The deployment enables the new workspace with the existing staging publishable key only; no secret/JWT/password is committed. Original Creator/commerce panels and their existing configuration remain present. Public key configuration remains blank/disabled in the integration source template. The reader still is not autoactivated on the Main portal. Some card destinations do not exist in this intentionally limited private build; that limitation is shown on the reader and full destination acceptance is pending.

The native successful deployment is evidence of publication, not proof of subsequent owner authentication or all runtime flows. Owner access may still require normal Sites sign-in; we did not initiate that flow. P01 stays in progress until remaining authenticated/nine-language/device/navigation gates pass.
