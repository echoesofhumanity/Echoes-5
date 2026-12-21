# Private creator test bucket — 2026-12-13

Only isolated project ymxpbkviadypsvahrqwt. User returned the authenticated dashboard session. Production project nlawhidxubnmoxtcxbiq, Main, Oracle, Admin V3, backups and existing accounts were not modified.

## Completed

Created NEW bucket eoh-stage-creator-synthetic through the supported Supabase Storage dashboard, not SQL metadata insertion. Creation toast and subsequent read-only database metadata verified public=false, file_size_limit=10485760 (10 MiB), and the intended nine MIME types: text/plain, application/pdf, image/png, image/jpeg, image/webp, audio/mpeg, audio/wav, video/mp4, video/webm. No paid plan, global storage limit, or versioning setting was changed.

Before policy installation, storage.objects had zero policies and the target owner_id column was verified. Applied isolated_creator_private_bucket_access with exactly two new policies scoped to this new bucket:
- INSERT for authenticated: own server-reserved file path, owner_id matching auth.uid(), <=10 MiB intent, own editable synthetic submission and can_submit membership required.
- SELECT for authenticated: a matching server file intent and either creator ownership or active synthetic editor membership.
- No anonymous, UPDATE or DELETE policy; no existing grants or policies replaced. Upload remains non-overwriting.

Read-only metadata confirmed private bucket and both scoped policies. New bucket has zero objects and writer membership table remains empty. No actual file was uploaded; successful upload/download and authenticated policy acceptance are still pending. Prior SQL role tests do not establish Storage HTTP behavior.

The bucket is conservatively capped at 10 MiB for this acceptance phase, even though the earlier generic intent validator permits larger audio/video metadata. Intents above this bucket cap cannot upload through its policy and bucket settings. The UI remains file-disabled until real authenticated upload acceptance and integration are completed.

## Account step

Opened only staging Authentication and the Create new user form. Prepared eoh-stage-creator@example.invalid; no password entered and Create user was not clicked. No existing user was opened, changed, assigned privileges or deleted. A second intended synthetic identity is eoh-stage-editor@example.invalid.

Creating new credentials through browser control requires the user to enter/confirm them directly. Return control on the prepared new-user form for that step. Never solicit or print passwords in chat, put credentials in git, insert Auth records using SQL, or change global Auth/email/security settings. No actual test account is claimed created yet.

After the two synthetic accounts exist, obtain only those exact account IDs, bind can_submit=true to the creator and active=true to the independent editor in the NEW staging membership table, then complete real login/upload/review/publish/withdraw acceptance. Existing accounts must never be reused for this test.
