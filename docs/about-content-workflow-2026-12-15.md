# P02 — About content workflow preparation

## Actual source changes and preserved baseline

The About page has 42 editable text fields in each of EN/TR/RU/DE/ES/FR/PT/ZH/AR: **378 existing values**. They were copied to `content-workspace/about/baseline.json` and checked against the original nine dictionaries, which remain unchanged. The new form displays those texts directly for editing; users do not edit JSON, HTML, translation keys or file paths. Separate per-language drafts stay in tab memory and can be exported as explicitly labelled draft files. This is not a server save/publication receipt.

`contract.js` requires the exact 42 keys, non-empty bounded plain text and a supported language. Public records must be published, language-matching, versioned and free of private fields. Application preflights all unique DOM bindings before changing anything. Text is assigned through textContent, and SEO description through the existing keyed metadata attributes. Link destinations, layout, effects, controls, header/footer and original dictionaries remain unchanged. No rich HTML or arbitrary file/URL publication is introduced.

The shared i18n module now emits `echoes:page-translated` after its existing async translation completes. The dormant About visitor reader listens only for About completion and applies an independently supplied public projection after full validation; obsolete language responses are discarded. Without a provider, the original page remains authoritative, with no new network request. On provider failure/withdrawal the freshly translated bundled baseline remains visible. Publication refresh must run the normal translation before the provider again; no realtime invalidation guarantee is made.

The new About editor/writer source is at `content-workspace/about/editor.html`. Its staging writer is gated separately by `aboutEnabled === true`, which is absent/false in existing source/deployment configuration. The writer uses the same memory-only staging authentication transport with separate About endpoints; it does not route About content through Stories or home cards. It supports full-snapshot draft/create/edit, review submission, reviewer inspection of all 42 texts, return/approval/publication/withdrawal, request replay and expected versions. These are prepared source paths, **not live verified About operations**. About-specific form/action copy is currently Turkish; nine content languages do not equal a completed nine-language About admin UI.

## Concrete installation package — not applied

[Proposed schema/RPC](sql/staging-about-snapshots-proposal.sql) creates only:

- `eoh_stage_about_snapshots` and `eoh_stage_about_events`;
- the dedicated `eoh_stage_about_private` schema with validation/mutation implementations;
- `eoh_stage_about_change` invoker API and `eoh_stage_public_about` invoker view;
- new-object-scoped policies/grants/indexes, including one published snapshot per language.

Existing synthetic memberships are read for author/reviewer permission, without permanent membership changes. Direct table writes are denied, drafts are private to owners/reviewers, self-review is denied, publication requires review, stale versions/replay conflicts fail, and history is retained. This is About **text snapshot** management, not the general large-file media backend.

[Rollback-only SQL acceptance](sql/staging-about-snapshots-acceptance-proposal.sql) is prepared for the actual 42-field Arabic baseline, independent roles, replay/direct-write/private-column/stale-version denials, publication and withdrawal. **Neither SQL file was executed this turn.** No database schema, RLS, Auth, Storage or existing security configuration was changed.

The previous explicit permission covered only the new home-card objects. The separate About objects require a bounded new authorization before installation. Main/Admin V3/Oracle/backups and existing Creator/card permissions remain outside this package. No user password/code or new Google sign-in is needed for schema installation or transactional SQL tests.

## Verification and next gate

53 local Node tests passed, including nine new About tests: baseline equality, public record validation, literal/atomic application, duplicate/missing binding rejection, stale-language protection, opt-in/no-session denial, separate endpoint/replay identity, mutation receipt validation, and shared i18n completion after the latest translation. Existing card/creator/file/feed checks passed. Node syntax checks also passed. SQL/server/browser/full-language-editor/image/device acceptance remains open.

P01 stays **acceptance pending**, not completed: two-account browser/device/full-destination gates remain recorded. Independent P02 source preparation proceeded rather than repeatedly retesting the same P01 local cases. P02 remains **in progress**. No new Site deployment or Main integration occurred in this continuation.
