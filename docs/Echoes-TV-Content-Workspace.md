# Echoes TV — content preparation without code

Open `/tv-control/`. The content panel supports file selection or drag-and-drop, title, category, content language, description, rights notes, age guidance, and series/season/episode fields. Video/audio, cover image and optional VTT/SRT subtitles can be previewed before saving. SRT is converted to VTT only for browser preview; the original file is preserved.

**Save draft on this device** stores the metadata and original files together in IndexedDB. The Library tab lists device drafts. Opening one restores its files into the form. Saving an edited draft updates the same entry. **New draft** starts a separate record and asks before discarding unsaved form changes. There is no automatic public publication or automatic transfer.

Storage scope is this browser and origin on this device. Browser data removal or eviction can remove these records; this is not a server backup or a shared administrator library. Local limits are 100 MB for each media file, 10 MB for a cover, 1 MB for subtitles, 250 MB overall and 200 drafts. Storage denial or quota errors do not report success or overwrite a saved entry. The write completes transactionally before the interface reports that the draft was saved.

## Existing authenticated server workflow

The existing `tv-api-config` remains unset until Oracle is ready. Its private media-upload button remains disabled. No service credentials or client-generated administrator role are introduced by the device workspace.

Once the verified upload API and existing identity integration are configured, the existing workflow handles media quarantine, persistent editorial drafts, independent review, publication and scheduling. Local device drafts are reopened into that same preparation form. The current server transport accepts **the media file only**: cover and subtitle transfer, age-guidance persistence and public asset delivery still need their own verified server support. The local preview must not be presented as proof that those files were uploaded or published.

No changes were made to Oracle, Radio, Admin V3, Supabase or server security configuration.

## Validation — 16 December 2026

`tv-control/tests/content-workspace.cjs` runs against a loopback server with synthetic files and no real account. Chromium acceptance covered:

- Real IndexedDB persistence of media, cover, subtitles and metadata across reload.
- Reopening saved files, real video playback and SRT subtitle preview.
- Series/season/episode fields and editing without duplicate records.
- File drop, starting another draft, malformed subtitle and oversized-file rejection.
- Preservation of the previous saved record after a rejected write.
- All nine languages, Arabic RTL, 390×844 and 1440×1000 overflow checks.
- No external requests or JavaScript page errors during the device workflow.

The existing server acceptance suite also passed all 16 tests without modification. Physical Android/iOS/Safari acceptance and real authenticated server upload are not claimed.

Reproduce with Node, Playwright, Chromium and FFmpeg:

```sh
node tv-control/tests/content-workspace.cjs
python -m unittest discover -s tv-server -p test_acceptance.py -q
```

`CHROMIUM_PATH` can select an installed Chromium executable. Browser tests generate synthetic fixtures in temporary storage and never connect to Oracle.
