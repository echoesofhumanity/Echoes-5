# Echoes 5 — P26–P28 producer UI localization/mobile checkpoint
Date: 2026-12-26. Isolated branch baseline c0ad63bda89b3e15e2d2dc6e591076e6daeee417.
Private owner-only acceptance Site v36 published successfully (source 18de69b31e5e8c45e1dae5020c34914755a31dde, deployment appgdep_6b2f8e2aa96881918a98638c1b6df91d). No Main, final integration, live public portal or staging/production database edits.

## Completed
- Producer profile/product/gallery/review panel: 91 UI text keys in tr, en, de, fr, es, ru, pt, zh, ar. Language selector independent from the persisted content language. Localized country names; all seven existing country codes unchanged.
- Arabic root direction RTL, other eight LTR. Logical layout, narrow gallery and variant sizing; localized file-picker trigger preserves prior MIME, size and gallery limits. Language switching updates text nodes without rebuilding the form or rewriting input values.
- No change to contract, common-session broker, review authority, price/stock locks, digital sale/delivery gate, CSP or server-side security.

## Evidence
- Previous Node shared-session suite: 66/66, plus 3 new locale and contract compatibility checks: 69/69. Syntax checks and git diff --check passed.
- Real browser local mock bridge only: all nine headings and document language/direction switched, 320px iframe (305px client with scrollbar) had no horizontal overflow, unsaved title/description/variant/price/stock and selected English content language survived Arabic switching. Synthetic Collection draft save returned v1 and rendered its English title with Arabic UI. Profile form country labels and localized button verified; native single-file chooser opened. Temporary test harness excluded from source and published package.
- No real authenticated device/database transaction or native operating-system chooser language was verified during this checkpoint; browser fixture did not contact the database.
- Private owner-only access retained.

## Still pending
- Owner's authenticated Android end-to-end mobile acceptance, including actual file selection and persistence, independent review/authorization with separately scoped accounts.
- Production full-resolution galleries, verified digital delivery/entitlement adapter, policy & external server links remain separate gates; no real data/money in staging.
- All 38 functional areas combined acceptance and backup/commit alignment before Main integration. No Main merge authorized by this checkpoint.
