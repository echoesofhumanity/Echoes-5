# P03 — Vision, Mission, Manifesto: source and local preview acceptance (2026-12-19)

## Preserved authored content

All 27 current page dictionaries and 15 page fragments were read from integration/commerce-v4124. Vision: 57, Mission: 66, Manifesto: 68 editable existing bindings. Each is present once per page; 191 total, 1,719 exact localized values. No original dictionary, fragment, CSS, link target, title or cinematic layout was rewritten.

The local source editor at content-workspace/institutional/editor.html presents independent page, UI and content languages, per-page/per-language in-tab drafts, literal previews, and a draft-file export. It supports selected-range bold/italic only on 88 existing ordinary paragraph-bound fields (Vision 25; Mission 30; Manifesto 33). Format is a string plus bounded ordered nonoverlapping offsets and enumerated marks; this is not raw HTML, arbitrary URL, embeds or freeform page layout. Meta descriptions are plain text. Editing a field clears its existing marks with status feedback. Original text is preserved; draft preparation is not server storage or publication. Editorial review of UI translations remains open.

The per-page reader is explicitly dormant without EchoesInstitutionalPublicProvider. It accepts only an exact published page/language/version projection, all expected fields, valid rich marks and complete unique DOM bindings. It preflights the entire update, restricts formatting to paragraph-bound spans and builds literal text nodes/strong/em elements; never assigns HTML or external links. A stale result after language changes is ignored. Normal dictionary translation remains the fallback and no additional request occurs without a provider.

## Verification

- 9/9 targeted Node tests passed: all original strings, binding catalogs, valid/invalid formatting, publication scope, private property rejection, DOM preflight and literal rendering, metadata, stale/dormant provider, nine UI dictionaries and source script order.
- Managed Chrome actual local preview: 27 page/content-language combinations; exact 57/66/68 counts; all nonempty, Arabic RTL, all other LTR, no desktop horizontal overflow. All 9 UI headings and directions verified independently of content language.
- Synthetic text with markup-like content rendered as literal bold text, with no img element. Switching page and content language preserved the draft and emphasis. Reload discarded the in-tab test.
- Owner-private Site version 7 deployed successfully from source ae3b741b38c15c6ec6251d15a7e0128aac9e9ef7; new P03 entry is explicitly local draft and preview only. Existing P01/P02 and creator/commerce panels kept. After deployment audience remained one allowed user, no groups/external visitors.
- No physical Android/Safari test, no browser test of actual full portal reader, no server publication/withdrawal or user login, no new backend. Preview is a field preview, not full cinematic visual acceptance.

## Next bounded implementation

P03 remains in progress, not accepted. The subsequent package requires new isolated versioned snapshot/event objects scoped by page and language, backed by server validation equivalent to the source contract, one published revision per page/language, strict role separation and independent human approval, expected version/idempotency and audit retention. Existing staging membership may be read only; no existing table/role/policy/production change. Prepare a concrete migration and rollback-only acceptance for positive transitions, cross-page/lang denial, invalid rich marks, replay conflict, stale version, self-approval denial, anonymous private visibility denial, publication & withdrawal. Securely validate with separate synthetic author/reviewer and real public reader; enable only in staging after acceptance. Keep Main, Admin V3, Oracle and Radio/TV untouched. Shared large-file handling remains a separate workstream.

