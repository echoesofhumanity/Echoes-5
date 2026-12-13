# Real authenticated creator/editor browser acceptance — 2026-12-13

Scope: isolated staging ymxpbkviadypsvahrqwt, separate staging-creator pages and local managed preview. No production/Main, Oracle, Admin V3, backups, existing real-user records, global security settings or payments were changed.

## Actual browser result

User completed real login for each designated synthetic account; browser visible status confirmed session AND membership. Tokens/passwords were not read, logged or committed.

One synthetic submission: 4fa36d56-38b5-422b-8fc7-33ecf2ce36c4, titled SYNTHETIC BROWSER CREATOR ACCEPTANCE 20261213. All state mutations below were performed through visible browser UI using the two independent authenticated sessions, not database-owner substitutions:

| Step | Actor | Verified state |
|---|---|---|
| Submit synthetic text | Creator | submitted v1, own list shows row |
| Begin review | Editor | in_review v2 |
| Request correction | Editor | revision_requested v3; creator refresh shows revision form |
| Send revised body | Creator | submitted v4 |
| Review revised body | Editor | in_review v5; revised text visibly read |
| Approve | Editor | approved v6, separate Publish action |
| Publish | Editor | published v7; creator list shows publication |
| Withdraw | Editor | archived v8; creator list retains record |

The real anonymous Stories provider was activated only in the disposable QA copy using the existing publishable staging key. Before Publish it displayed a successful empty EN list while the source submission was approved. After Publish, a manual real-provider refresh showed the synthetic title and summary; opening Read story displayed the REVISED body. After Withdraw, another real-provider refresh showed the empty message and removed the card. This proves refresh-based publication/withdrawal, not push/live subscription behavior.

Read-only database cross-check restricted to this exact synthetic ID confirmed eight ordered events matching versions 1–8, one preserved revision, archived source and linked public row, published_at=null, and zero files. Nothing was deleted.

## Remaining acceptance

This completes the real authenticated TEXT submission/review/revision/approval/publication/withdrawal cycle in Cloud Chrome. It does not complete file upload/download/recovery, physical-device or Safari acceptance, full translated production editor UI, or whole-portal readiness. File upload remains disabled in the current staging UI despite the newly created private bucket and scoped policies.

Source/application code was unchanged in this browser run; the earlier 85 local regression passes are historical and were not repeated or relabeled as new browser checks. Production source config remains unchanged; repo staging config remains blank, with no credentials. Test record stays archived for audit and the two synthetic accounts retain only their separate staging memberships.

Next implementation/acceptance item: enable a bounded synthetic file-intent/upload/confirmation/retry/download path against the private bucket, then verify it with actual authenticated Storage requests before marking it complete.
