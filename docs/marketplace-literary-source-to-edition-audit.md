# Echoes Literary Collection — Source-to-edition audit (D4)

**Scope:** prelaunch only; no public paid download, checkout or EC transfer. Source inspection of the existing `Echoes-5` development branch on 2026-11-29. This document is not a rights approval, editorial acceptance or verified ebook deliverable.

## The Living Blueprint / İnsanlığın Yaşayan Tasarısı

- English full reading HTML: `books/the-living-blueprint-en.html` (354,057 source characters; 32 `class="chapter"` sections observed).
- Turkish reading HTML: `books/insanligin-yasayan-tasarisi-tr.html` (321,544 source characters; present and readable as source; its structure differs from English).
- Existing storefront: `storefront.html#living-blueprint`. The storefront currently states the book is free to read in Turkish and English and that sales are disabled.
- **Next gate:** editorial comparison of TR/EN editions, chapter/section mapping, print styles, cover/metadata, accessibility, export to PDF and EPUB, validation and checksums.
- Do not assume the two language editions are identical solely from file presence or lengths.

## Shorter Than the Others — A Story of a Lifetime

- Existing English literary source: `literature/shorter-than-the-others.html` (15,368 source characters; 14 HTML `<section>` blocks).
- The source labels itself `ECHOES LITERARY EDITIONS · PREVIEW`. The source is public reading HTML, not a verified complete commercial poetry collection.
- **Next gate:** confirm whether the intended product is this 14-section long poem or a larger poetry book; verify Turkish edition if offered; create approved publication edition(s) and PDF/EPUB exports.

## Price and accounting reference

- Blueprint: **900 EC**; poetry: **500 EC**; two-book bundle: **1,200 EC**.
- Proposed allocation: **97% humanitarian fund / 3% operations** before taxes, payment fees, refunds and accounting classification; these issues require approval before live sale.
- Neither product has verified delivery assets, rights approval, license code or entitlement server. Keep `checkout_enabled=false` and `sale_enabled=false`.

## Acceptance gates for both works

1. Confirm exact commercial edition, scope and language(s); author/publisher rights and distribution license.
2. Editorial proof and consistency review; final cover, ISBN decision, accessibility and publication metadata.
3. Generate PDF and EPUB from approved source; validate page flow, embedded typography, EPUB structure and mobile reading.
4. Record each file's private storage key, SHA-256, MIME type, byte size, malware scan and reviewer sign-off.
5. Validate server-side buyer entitlement, expiry, refund/revocation and short-lived signed download URLs using isolated staging.
6. Keep public preview and paid deliverables distinct; do not put paid files in GitHub Pages.
7. Only after all gates, tax/payment compliance and explicit launch approval may checkout be enabled in the final production stage.

**Repository boundary:** do not change `main`, Admin V3, backups, Oracle, radio, existing Merchandise cart or production database as part of this audit.
