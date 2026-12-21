# Package B — P07–P09 isolated staging server acceptance

Current status: staging installation and prerequisite acceptance complete; common final acceptance pending; no production closure.

- 2026-12-21: 20261220212314 isolated_protection_response_alert_missing applied only to free echoes-response-staging ymxpbkviadypsvahrqwt; source SQL confirmed against integration commit b2bc0f21d5c40dba160137c24d51d6138350dce5. Actual PostgreSQL P07_P09_PROTECTION_ROLLBACK_ACCEPTANCE_OK passed.
- Post-rollback: six new private RLS tables, zero rows; direct anon/auth SELECT and auth INSERT denied. New eoh-stage-protection-synthetic bucket private (512 KiB object cap, 4 slots / 2 MiB total), zero new objects. Existing 118 tables, six private buckets, four objects, four Auth users, policy fingerprint baf9c85793e2ec2a1774dc44eeedf049, 24 INFO and 7 pre-existing WARN findings unchanged; response_private untouched.
- 18/18 targeted Node tests passed. Actual Chrome anonymous HTTP 12/12 passed: P08/P09 synthetic public reader HTTP 200 empty, P07 public denied 400, protected snapshot/detail/mutation 401, six private table endpoints 406. Actual authenticated positive/negative HTTP and binary upload not exercised.
- Actual Chrome nine-language login gate passed: each language heading localized; Arabic RTL, other languages LTR; protected session hidden; no horizontal overflow at observed browser viewport. Not physical mobile or Safari acceptance.
- Owner-private Site v17 deployed successfully from 28db5345459080e53f2856e080e53f41de401374; access reconfirmed custom, one owner, zero editors/groups/external visitors. Only private Site uses enabled staging publishable configuration; integration source remains disabled.

## Remaining common gate
- Actual synthetic authenticated role-positive/negative browser and HTTP, publication and withdrawal; protected file upload and denied direct reads, reliable server-side scanning/retention/proxy, real device and Safari checks.
- Existing response_private coexistence/integration only with separate verified scope; no real cases, people, photographs, emergency dispatch, notifications, real rescue or authorities integration. Governance and consent/privacy plus external services remain separately authorized.
- Main, Admin V3, Oracle and production remain unchanged. No paid service. Before integration, backup Main and integration branch, reconcile commits, common regression and explicit approval.

Next package: C — Academy P10–P15. Do not repeat successful Package B prerequisite checks unless a regression requires it.
