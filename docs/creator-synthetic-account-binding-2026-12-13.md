# Synthetic account binding — 2026-12-13

Only staging project ymxpbkviadypsvahrqwt. User created and confirmed both exact synthetic Auth accounts through the dashboard. Read-only lookup was restricted to their two exact synthetic emails; no existing real account was modified.

Bound through one guarded transaction in the NEW public.eoh_stage_creator_editors table:
- eoh-stage-creator@example.invalid / 4bfb29ce-bd8a-4dc6-b14a-0b2d4f2379b4: active=false, can_submit=true, synthetic_only=true.
- eoh-stage-editor@example.invalid / 22077804-1872-4a56-9b68-1361a31e4a29: active=true, can_submit=false, synthetic_only=true.

Before inserting, validated both exact IDs/email/confirmation and refused pre-existing memberships; no upsert or password change. Returned rows verified the intended separation. No production/Main/Admin V3/Oracle/backup change.

Recreated an isolated managed preview using an existing publishable staging key only in the disposable QA copy. Repository config.js remains blank and no password/session/key was committed. Staging producer login page visibly showed the configured connection and enabled login. Only the exact synthetic creator email was prefilled.

Browser secure credential request returned origin_changed on the local preview, before any password or login submission. This is an autofill limitation, not an authentication rejection. Actual creator/editor browser login and file upload acceptance remain pending manual secure login. Do not log passwords or extract them from browser state.

No real submission or file was created in this step. Previous SQL role/transition tests and 85 local tests remain historical evidence; they are not relabeled as successful authenticated browser tests.
