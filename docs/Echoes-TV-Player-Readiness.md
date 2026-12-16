# Echoes TV player — test loop and server readiness

The public `tv.html` player shows an owned eight-second MP4 ident on a continuous local loop while the Oracle broadcast origin is pending. The ident is silent H.264/AAC, 640×360, approximately 35 KB, served by the portal itself. It does not contact Oracle. A turquoise test indicator and translated test notice distinguish it from actual broadcast playback.

## Connection contract

`tv-broadcast-config` in `tv.html`:

```json
{"hls":null,"fallback":"assets/media/tv/echoes-tv-test.mp4"}
```

After Oracle access and HTTPS delivery are restored, replace only `hls` with the verified public HTTPS HLS playlist URL. Keep the fallback. Never put SSH keys, stream keys or management tokens in this configuration. HLS is played natively where supported, otherwise through the repository's pinned hls.js 1.6.13 copy (Apache-2.0 license included).

The server must serve a playable, current H.264/AAC playlist and all referenced segments over HTTPS. It must allow the portal origin through CORS. Verify MIME types, manifest/segment freshness, mixed-content protection and unauthenticated public playback separately from management access. Do not place a management API behind the public player URL.

The existing `tv-info-config` is separate: it remains unconfigured until the verified `/api/tv/info` service is available. Its anonymous heartbeat is sent only when the player is in live mode and playback progresses. Test-loop playback is excluded. Missing counters remain `—`; no synthetic audience or schedule is published. The existing archive catalog configuration is preserved.

## Behaviour

- Muted autoplay, native playback controls, inline mobile playback, pause/resume and fullscreen where the browser supports it.
- Nine translated playback states, persisted language and Arabic RTL.
- Live badge lights red only while configured HLS is actually playing.
- Live load failures have bounded retries and then return to the MP4 loop; the viewer can retry the broadcast.
- HLS library load failure or timeout also returns to the loop.
- If the test media fails, the branded slate and retry button remain available.
- Page exit releases media, timers and HLS resources; restored pages reconnect.
- Archive controls and Media TV-card return navigation remain intact.

## Validation — 16 December 2026

Local Chromium 143 (headless) tests passed against a synthetic HTTP origin before Main integration:

- Real MP4 decoding, muted autoplay, loop boundary, pause/resume.
- Nine languages, persisted selection, Arabic RTL, 390×844 and 1440×900 overflow checks.
- Actual hls.js playback of a locally generated HLS fixture, with no Oracle connection.
- Failed HLS-library request returning to the test loop, retry visibility and no false live badge.
- No JavaScript page errors in those scenarios.

Synthetic DOM/media-event tests also passed for URL restrictions, bounded native-HLS retries, fallback, manual retry, missing configuration, autoplay rejection and page lifecycle cleanup. FFmpeg decoded the complete MP4 without errors.

Reproduce state tests with Node and jsdom 26:

```sh
node tests/tv-player-state.cjs
```

Reproduce browser tests with Node, Playwright, FFmpeg and an installed Chromium (optional `CHROMIUM_PATH` override):

```sh
node tests/tv-player.cjs
```

The browser test generates its own temporary HLS fixture and loopback server. Test dependencies are development tools and are not loaded by the portal.

Not claimed: physical Android/iOS/Safari acceptance, Oracle-origin playback, long-duration capacity, real audience telemetry, server admin access or public live broadcast readiness. Oracle, Radio, Admin V3 and Supabase were not changed. Oracle recovery remains a separate operation requiring approval before backup, reboot or system changes.
