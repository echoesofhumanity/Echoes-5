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
