# Commerce v4124 acceptance — 6 December 2026

Source examined: integration/commerce-v4124 at 1366e5bfb7c9590504b9f9c8785f4b09c735af6c.
Main baseline: 7c086133690e9037e0b6e83e1cb845c19720836c.

## Executed evidence

- Actual Cloud Browser Chrome against an isolated managed preview of the checkout; no real payments or customer information.
- Physical Tee 1,990 EC + Academy PDF 700 EC + Media PDF 500 EC: mixed cart total 3,190 EC; country and missing address validation; generated order DEMO-4B117E2F-1D5B-4297-A55B-EDCD54ED711E.
- Payment simulation: 100,000 → 96,810 EC. Academy independent line refund: +700 → 97,510; Media independent line refund: +500 → 98,010. Refunded Academy access removed while Media access remained. Both ultimately revoked.
- Physical fulfillment: packed → shipped → delivered → return requested → approved → return shipped → received → refund review → restock approved. Physical refund +1,990 → 100,000 EC; Tee M/Ivory stock restored from 98 to 99.
- Separate digital order DEMO-ED313B40-22F1-4A88-A1D2-333D1964665F: 900 EC payment simulation and full refund; balance restored from 97,110 to 98,010 at that point in the sequence.
- Producer UI: create, select six local synthetic PNG images, submit seller, reviewer approval, submit product, reviewer approval, publish. Six thumbnails and published preview appeared. Changing cover revoked publication and returned product to review. Reopening the saved product retained all six decoded 100×100 images, second-image cover selection and V0–V6 version history. Browser policy self-test displayed 13/13.
- EN/TR/RU/DE/ES/FR/PT/ZH/AR: heading, language and direction switching. Arabic persisted through reload with dir=rtl.
- Marketplace and Merchandise each checked at 390 and 1440 px iframe viewports in Chrome for all nine languages. Effective layout widths 375 and 1425 px due to scrollbars. After fix scrollWidth equalled clientWidth in all 36 measurements. This is responsive viewport testing, not real handset, touch, iOS or Safari emulation.
- Visual inspection: deep navy/turquoise atmosphere, illuminated product stage, RTL layout, common navigation and library. Approved producer stories are required; absent approved stories remain a truthful placeholder.
- Academy and Media entry links were clicked in Cloud Browser; each showed only its own channel PDF in the common catalog.
- GitHub CI on 361b0d8: isolated PostgreSQL smoke run 47583630943 succeeded. Legacy Chromium mobile/touch + desktop UI smoke run 47583685608, job 145873693497, succeeded. This legacy smoke covers the archived route, not the new commerce route.
- Root marketplace.html?utm_source=acceptance#library correctly retained query and opened library after redirect following the fix.
- Node regression: 46 reported tests passed, including nine commerce engine test files and 12 entry-route cases. These are runner counts, not an extension of the historical 88 checks. Producer policy self-test: 13/13. Academy classroom contract tests: 29/29. git diff --check passed.

## Fixes

1. Preserve query strings and hash destinations in Marketplace, Merchandise and EC root entry redirects; preserve each storefront entry's intended view and default EC wallet destination.
2. Fix navigation grid minimum sizing and long translated labels causing horizontal mobile overflow (EN/RU/DE/FR in initial measurement). Give Digital Library a readable 16 px, 44 px minimum navigation control. Wrap long order identifiers.
3. Retain old implementation tests against explicit legacy reference files; add executable tests for active redirect behavior. Legacy modal test now matches its existing guarded target.showModal call. No test assertions were deleted.
4. Align the main synthetic workflow with archived reference checks and add active commerce engine/entry/policy checks. Existing legacy Playwright smoke now targets the retained legacy route. Its mobile/touch and desktop execution was subsequently confirmed by CI, as recorded above.

## Verification limits and remaining acceptance

Safari/WebKit is not exposed by the selected Cloud Browser; no Safari pass is claimed. Real-device touch/keyboard and iOS behavior remain unverified. Nine-language layout and selected text checks do not constitute full editorial review of every form and status message. All-language end-to-end checkout/refund repetition, image replacement with retained prior-image content, last-item races across browser contexts, and complete all-language checkout/refund dialogs have not yet been verified in this acceptance run. They must not be reported as passed.

Only synthetic/local commerce is implemented and tested here. Server work remains separate: authoritative authentication/RBAC and reviewer identity, atomic multi-user inventory/reservations, transaction idempotency, durable wallet/order ledger, secure payment verification, private files/entitlements/scanning, external carrier and payment-provider refund integration. Browser policy role fixtures and localStorage do not provide production security. No real money capability was enabled.

## Integration gate and rollback

Do not merge Main until remaining applicable browser acceptance and CI checks have been completed or explicitly scoped by the owner. This report does not certify final acceptance or production readiness. Main and protected paths must remain unchanged while the gate is open.

Before a later merge, re-read Main and integration heads, verify exact changed paths exclude Oracle, Admin V3 and existing backups, and create a new uniquely named rollback branch at the then-current Main SHA. Use a merge commit with the tested integration head, never force-push Main. After merge, wait for the actual Pages deployment and verify live Marketplace/Merchandise, wallet, library and Academy/Media routes. If failed, revert only that merge commit through a normal commit and re-run live tests; preserve unrelated concurrent changes and all existing backups. The baseline above is evidence, not a claim that a remote rollback branch has already been created.


## Follow-up acceptance — same-day continuation

This section updates the earlier remaining-work list; it does not turn a simulation into physical-device evidence.

### Newly completed

- Nine languages: actual Cloud Browser order → payment simulation → full 900 EC refund. Each restored the 100,000 EC baseline.
- Nine languages on desktop and at 390 px CSS viewport: combined Academy 700 EC + Media 500 EC order, simulated payment, independent Academy refund then Media refund. Each cycle followed 100,000 → 98,800 → 99,500 → 100,000 EC. Arabic RTL refund dialog measured 337 px outer width and 320 px client/scroll width, with no internal horizontal overflow.
- Real two-tab competition in Cloud Browser, same origin/profile: 98/99 Tee M/Ivory held under DEMO-8F691119-8F51-4611-9B5F-2FEA2825ABAD; both tabs reviewed quantity 1 before near-concurrent confirmations. Exactly one created DEMO-53A78308-47AE-498B-A221-3AE55E10995B; the other displayed “Order could not be saved”. Both test reservations were cancelled; stock returned to 99. This is a same-browser test, not multi-device or multi-user server atomicity.
- Added a same-origin Web Locks wrapper around 13 order/payment mutation handlers. Unsupported lock environments fail closed. Duplicate pending activation is ignored. Expiry reads no longer perform unsynchronized writes that could overwrite another tab’s order.
- Found and corrected image replacement failure: duplicate image content caused persistent validation to reject after the visible gallery had already changed. Replacements now prepare/validate all image data, check the product snapshot is current, and save the new revision before mutating the live gallery. Failed validation or storage leaves the current state/image untouched. Successful registry tests confirm old image bytes remain in the previous version.
- Final local regression: 53 runner results passed, including 4 concurrency/lock cases and 3 gallery replacement cases. Academy classroom: 29/29. Producer policy: 13/13. Inline script syntax and whitespace checks passed.

### Evidence IDs for independent two-line refunds

| Language | Desktop order suffix | Mobile-width order suffix |
| --- | --- | --- |
| EN | EF11E930-1B8A-475A-AF18-413A940050C8 | DDA78D60-A807-45AA-9D19-4A15E29B073C |
| TR | 8ADF08F9-E9AE-4365-96E7-49DB47EBCBDD | B5467103-17DA-49DA-8C9C-2CD82DCF0BAD |
| RU | 2BF811B6-A439-4F9C-944F-09262A682BC8 | 3198C34D-04A5-4BBB-9054-597B66127C31 |
| DE | EAF6ADD9-41EE-4D67-8525-C9C16D00F34D | 61B31FCC-5BD3-41C1-937E-7B50AC7837F0 |
| ES | BD479576-A411-41C1-B115-E4013EAE9463 | CE88EEE0-6F23-4ED5-B1C8-F87D3BE5AA8B |
| FR | 40B2E433-5F63-419F-86D4-2A0EE095238C | 87113217-98E0-4ADD-A04B-1256818241BE |
| PT | FF87E058-1176-4653-BE83-664AA3C30C46 | 3B01F8F1-46C8-40FA-9063-5DDB0C05832B |
| ZH | 38D90BD2-89A2-4284-A007-5F35BDAEBBA8 | 3165E223-25E4-460D-B8E1-591CB89299A3 |
| AR | EF377A69-4009-4AE7-AC45-B5F6EE611848 | 8862A2E4-4003-4FC3-98A3-3F3C5E813BF5 |

Each suffix is prefixed with DEMO- in the actual order record. Rows document observed browser output; they are not seeded production orders.

### Concrete blockers remaining

Browser inventory exposes only cloud Chrome. No physical Android/iPhone or Safari connection is available; plugin discovery did not expose a usable real-device provider. No real-device/Safari pass is claimed.

After correcting image replacement, a unique PNG upload was attempted through the supported file chooser. The upload permission gate reported that permission was declined. No workaround or retry was attempted. Therefore the revised replacement path passed code/registry tests but its final successful image replacement in Cloud Browser remains unverified. Earlier six-image upload, publication, cover revision, reopening and version-history checks remain valid for their recorded scope.

Main integration and post-merge live acceptance remain held under the original acceptance condition, including the user's explicit real-device requirement. No merge, deployment, remote rollback branch, real payment enablement or protected-path change is claimed by this continuation.
