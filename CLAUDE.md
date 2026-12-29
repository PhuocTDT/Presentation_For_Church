# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Source Of Truth

- `docs/README.md`
- `docs/architecture.md`
- `docs/rules.md`
- `docs/debugging-playbook.md`
- `docs/feature-workflow.md`
- `docs/ui-guidelines.md`
- `docs/data-contracts.md`

Caveat: `band-comm-plan.md` is the original **pre-GĐ2** plan (LAN server, mDNS, `cloudflared` Tunnel) and is history only; `docs/architecture.md`, `docs/data-contracts.md` and `README.md` describe the current relay design.

## Operating Rules

- Read the repo docs before changing code.
- Check `git status` first so you don't clobber the user's in-progress changes.
- Inspect the exact file(s) you will touch, not just the summary.
- Preserve unrelated user changes.
- Keep changes small and verifiable.
- If behavior changes, update the matching docs.
- Record every change in `changelog.md` (see existing entries for the expected format/detail level) — this is an explicit rule in `docs/rules.md`, not optional cleanup.

## Project Overview

Electron desktop app for church worship presentation (song library, Vietnamese Bible lookup, media backgrounds, drag-and-drop schedule). Two-window architecture: Operator (control) window and Live (projection) window. The operator window is `index.html` (markup + CSS) with its JavaScript in `src/renderer/` (`operator.js` is the main monolith, `band-panel.js` / `band-gate.js` the Kênh Band sidebar and login gate, `inline-events.js` the click/change table for static markup); `live.html` is still one monolithic HTML+JS+CSS file. Wherever this file says renderer logic is "in `index.html`", look in `src/renderer/operator.js`. **The operator CSP is `script-src 'self'`: inline `<script>` and `onclick=` are blocked** — static markup uses `data-on-<event>` + an entry in `inline-events.js`, elements built at runtime use `addEventListener`. `edit-song.html` was dead code and has been **deleted**; the real song editor is the `#song-editor-modal` embedded inside `index.html` (`openSongEditor()`, `renderLyricsEditor()`, ~line 6150+), including its redesigned minimal look (`docs/ui-guidelines.md`).

A second subsystem, **Kênh Band**, runs inside the same app: a sidebar in `index.html` (`#bandPanel`) that talks to a **Cloudflare Durable Object relay** (`cloud/worker/src/room-relay.js`, one instance per room) via `src/band-comm/relay-client.js` — both the operator (laptop) and band members (phones, via the web client in `comm/mobile/`) are WebSocket *clients* connecting outward to `channel.worship-official.link`. There is no LAN server and no Cloudflare Tunnel in this path (that was the pre-GĐ2 architecture; it was fully replaced, not layered on top). The old LAN server (`src/band-comm/server.js` and its helpers `ws.js`, `mdns.js`, `accounts.js`, `cognito-jwks.js`, `protocol.js`) and the `cloudflared`-spawning code in `main.js` have been **deleted** (git history has them). Auth for the shared account system goes through a separate Worker (`cloud/identity/`, domain `identity.worship-official.link`) backed by AWS Cognito. `cloud/worker/` and `cloud/identity/` are deployed independently (`wrangler deploy` in each) and are **not** bundled into the Electron build. On the operator side, `src/band-comm/operator-auth.js` (behind `main.js`'s `band-operator-auth-*` IPC handlers) gates the whole subsystem — the relay client doesn't start until the operator is Cognito-authenticated. The local song library is pushed to the cloud by `syncLibraryToCloud()` in `src/band-comm/relay-client.js` (debounced + retried; the payload is built by `getLibraryIndex` in `main.js`) → `POST /library-sync` on `cloud/worker/`, so the web page `comm/setlist/` (served at `/setlist/`) can browse songs, create new ones (sent to an operator review inbox in the Durable Object, approved in the sidebar) and preview slides without the operator's laptop being online. (`src/library-sync.js` is unrelated to the cloud: it only merges song libraries from older installs on the same machine.)

A third subsystem, the **public website** (`website/`), is a separate static site deployed independently to Cloudflare (`cloud/website/wrangler.toml`, domain `worship-official.link`) and **not** bundled into the Electron build either. Three independent pages, each its own HTML+JS+CSS with no shared bundler: `index.html`/`app.js` (marketing landing page, including a client-side-only Kênh Band demo with no real backend calls), `portal.html`/`portal.js` (operator self-service dashboard — Cognito login/session refresh, room & member management, talks to `identity.worship-official.link`), and `admin.html`/`admin.js` (internal admin console over the same identity backend). All three set a strict CSP (`script-src 'self'`, no `unsafe-inline`) — buttons rendered dynamically via `innerHTML` must be wired with delegated `addEventListener` + `data-act`/`data-*` attributes (see the pattern already in `admin.js`), never inline `onclick="..."`, or the handler silently no-ops with only a console CSP warning.

## Build & Run

```bash
npm install
npm start          # electron .
npm run build:win  # electron-builder --win  (nsis + portable)
npm run build:mac  # electron-builder --mac  (dmg)
npm run build       # both platforms
```

**Releasing:** bump the version, write `docs/release-notes/v<version>.md` (first line = release title), merge to `main`, then the user runs Actions → **Release** (`.github/workflows/release.yml`), which builds the signed content-free Android APK (secrets `ANDROID_KEYSTORE_BASE64`/`ANDROID_KEYSTORE_PASSWORD`, see `mobile/README.md` "Phát hành") and the Windows app, and creates a **draft** GitHub Release for them to publish.

No linter and no `npm test` script are configured. Tests live in `test/` (unit: `node --test test/*.test.mjs`; `*.e2e.mjs` drive the real Electron app or a local relay). Manual verification is still required for every change — run the app and exercise the touched flow.

On Windows, `npm start` fails if `ELECTRON_RUN_AS_NODE` is set in the shell environment (Electron loads as plain Node instead); unset it first if `app` comes back `undefined`.

The `cloudflared` binary is **gone**: the `postinstall` hook, the `extraResources` entry, `scripts/fetch-cloudflared.js`, the `spawn`/tunnel helpers in `main.js` and the `band-comm-tunnel-*` / `band-comm-open-firewall` IPC handlers were all removed (pre-GĐ2 leftovers; `open-firewall` also wrote an elevated PowerShell script into `%TEMP%`).

**Tailwind is a static build, not the Play CDN.** `index.html` loads `src/css/tailwind.generated.css` (committed, built from `tailwind.config.js` by `npm run build:css`, which `build:win/mac/all/store` run automatically) and Google Fonts live in `fonts/google/` + `src/css/google-fonts.css` (regenerate with `node scripts/fetch-google-fonts.js`). **After adding/changing Tailwind classes in `index.html`, run `npm run build:css`** or the new classes won't exist. The renderer must work offline and must not load remote scripts/fonts/images.

**Desktop release builds ship NO content** (the Android APK in `mobile/` bundles `data/` by default for the owner's own use; build with `-PkhongKemNoiDung` for any public release; `media/` is downloaded in-app from R2 via `GET /media-pack`, login required)**:** `data/` (Bible XML, `songs.json`) and `media/` are not packaged (decision 2026-10-03). The repo's `data/` folder is only used by `npm start` dev runs and as a fixture source; users import their own content following `templates/import/HUONG-DAN-NHAP-DU-LIEU.md` (songs: `.txt/.docx/.json`; Bible: Zefania XML; media: File → Import Media). The import code (`importSongArray`, `validateBibleXmlText` in `main.js`) treats every imported file as untrusted — keep the size limits, schema checks and content-based de-duplication. Code must keep working when `getBundledDataDirs()` is empty. E2E tests that run the real app from a data-less copy: `node --test test/data-import-flow.e2e.mjs` (uses `test/_e2e-app.mjs`; never name a helper `.js` file next to a directory of the same base name — `electron <dir>` will run the file instead and fork-loop).

**Microsoft Store build:** `npm run build:store` (config `electron-builder.store.js`, needs `STORE_IDENTITY_NAME`, `STORE_PUBLISHER`, `STORE_PUBLISHER_DISPLAY_NAME` from Partner Center). Process and review: `docs/microsoft-store-readiness.md`, tracker: `docs/microsoft-store-checklist.md`.

`website/` and `comm/mobile/` have no build step either — edit the HTML/JS/CSS directly and reload; `website/serve-website.js` is a plain-Node static server for local preview of `website/` only (`node website/serve-website.js`, port 3333).

## Typical Change Paths

- Data or schema change: `main.js` + `src/schema.js` + docs
- Renderer / schedule / library change: `index.html` + docs
- Live display change: `live.html` + docs
- Song editor UI change: the `#song-editor-modal` block inside `index.html` (the old standalone `edit-song.html` was deleted) + docs. Rich formatting (per-range colour/size/font/shadow/outline, brush/marker backgrounds, animations) lives in `src/editor/` (`rich-model.js` data + sanitizer, `rich-render.js` shared renderer also loaded by `live.html`, `seg-panel.js` per-slide panel, `text-fit.js` the ONE auto-fit algorithm used by both index.html and live.html — never fork it per window; `comm/setlist/text-fit.js` is a byte-identical copy, re-copy after editing, `brush-shapes.js` real brush outlines, `color-picker.js` / `color-dialog.js` Office-style colour UI); see `docs/data-contracts.md` "Định dạng giàu cho bài hát". Songs only — Bible items never carry `rich`.
- Operator window language (vi/en) change: `src/i18n/i18n.js` (engine) + `src/i18n/en.js` (hand-maintained Vietnamese→English dictionary; key = exact Vietnamese source text) + `src/i18n/vi.js` (English source text that remains → Vietnamese) + the Settings → Chung → "Ngôn ngữ" row in `index.html` + `MENU_EN` in `main.js` + `docs/ui-guidelines.md` "Ngôn ngữ giao diện". New static Vietnamese UI text MUST get an entry (enforced by `test/i18n.test.mjs`). Tests: `node --test test/i18n.test.mjs test/i18n.e2e.mjs`.
- Operator window skin/theme change: `src/css/ui-themes.css` (tokens `--u-*` per skin + overrides under `html[data-ui-skin]`) + the `UI_SKINS`/`applyUiSkin()`/`renderUiSkinPane()` block and the Settings → "Giao diện" pane in `index.html` + `docs/ui-guidelines.md` "Skin giao diện". Default `classic` must stay byte-for-byte the current look (no attribute set). Pop-ups/dialogs follow the skin too (section 9 of the CSS: Settings `--stg-*`, Edit Song `--se-*`, Tailwind `.modal-overlay` boxes, `inPageDialog` `.ws-dialog*`, `#context-menu`, `#bandGateModal`) — a new modal must be covered there. Tests: `node --test test/ui-skin.e2e.mjs`.
- YouTube (Schedule/Live/Screen Monitor) change: `src/youtube-util.js` + `main.js` (`youtube-resolve`, `live-send-youtube`, `youtube-state`, Referer, `updateLiveFrameHint`) + `preload.js` + `live.html` (`#yt-layer`) + `index.html` (khối "YouTube trên Screen Live" + `#screen-monitor-panel`/`#ytp-*`) + `src/css/ui-themes.css` (`.yt-ctl`) + `src/i18n/en.js` + `docs/data-contracts.md`.
- Schedule image/video items (file projection) change: `src/schedule-media.js` (item format + sanitizer) + the `Mục Schedule "ảnh" / "video"` block in `index.html` + `live.html` (`#media-layer`, `#yt-layer`) + `main.js` (`import-dropped-media`, `load-media`) + `preload.js` + `docs/data-contracts.md`. PowerPoint projection was tried and removed before 3.5.0; `docs/plan-chieu-file.md` is history. Tests: `node --test test/schedule-media.test.mjs test/schedule-media.e2e.mjs`.
- YouTube download (tab **YTB**, offline playback) change: `src/youtube-download.js` (Electron-free: verified tool install, yt-dlp args, download list) + `main.js` `youtube-download*` IPC + `preload.js` + `src/local-player.js` (shared by `index.html` preview and `live.html`). Not in the Store build (`process.windowsStore`). Tests: `node --test test/youtube-download.test.mjs test/youtube-download.e2e.mjs`.
- Screen Live display / OBS lower-third change: `src/live-display.js` (pure display choice; `test/live-display.test.mjs`) + the `[LiveWindow]` block and `obs*` functions in `main.js` + `src/obs/` (localhost-only server, keep the Host check and no CORS; `test/obs-output.test.mjs`, `test/obs-output.e2e.mjs`, `test/live-window.e2e.mjs`) + `docs/data-contracts.md` "Màn chiếu".
- Service URLs / support contacts: only in `src/app-config.js` (desktop) and `website/config.js` (website); Cognito ids in each Worker's `wrangler.toml` `[vars]`. Domains in HTML CSP metas are static and must be changed by hand. Test: `node --test test/app-config.test.mjs`.
- Android app change: `mobile/` (read `mobile/README.md`). It loads the desktop's `live.html`, `index.html` + `src/renderer/operator.js` (song editor), `src/band-comm/relay-client.js`, `src/i18n/`, `src/editor/`, `src/obs/`, `src/local-player.js` through `mobile/build-www.mjs`, so changes to those files affect Android too. Tests: `node --test test/mobile-panel.e2e.mjs`, `gradle testDebugUnitTest` in `mobile/android`.
- iPad/iPhone app change: `mobile/ios/` (read `mobile/ios/README.md`). Swift Playgrounds app package sharing `mobile/www` with Android; `node mobile/build-ios.mjs` packs the web part into `www.pack` (not committed). A new `{op}` must be added to both `MainActivity.java` and `Panel.swift`; `displayVersion` in `Package.swift` must match `package.json`. It can only be compiled on macOS: the **iPad** workflow (`.github/workflows/ios.yml`) builds it and runs `test/ios-selftest.js` in a simulator.
- IPC contract change: `main.js` (the matching `ipcMain.handle(...)`) + `preload.js` (the matching `contextBridge` method) — the two must be renamed/added together
- Kênh Band relay/protocol change: `cloud/worker/src/room-relay.js` (the Durable Object — this is where the actual server logic lives now) + `src/band-comm/relay-client.js` (operator side) + `comm/mobile/app.js` (phone side) + `docs/data-contracts.md`. Operator-only HTTP endpoints of `cloud/worker/src/worker.js` (`/library-sync`, `/setlist/ack`, `GET /setlist`, `/gallery*`) require `X-Admin-Secret` (verified through the room's Durable Object); `POST /admin/config` only lets the room owner (Cognito token email == `operatorEmail`) re-set the secret — keep both rules (tests: `test/relay-operator-auth.test.mjs`). The old LAN `server.js` no longer exists.
- Kênh Band identity/auth change: `cloud/identity/src/worker.js` (deploy with `npx wrangler deploy` from `cloud/identity/`) + `main.js`'s `band-operator-auth-*` IPC + `src/band-comm/operator-auth.js` (operator laptop) + `comm/mobile/app.js` (phone) + `website/app.js`/`website/portal.js`/`website/admin.js` (all three call `identity.worship-official.link` directly)
- `/setlist/` web page (setlist composer / new song / slide preview): `comm/setlist/*` (+ `slides.js` shared rules must match `normalizeSongLyrics` in `cloud/worker/src/room-relay.js`) + the Worker routes in `cloud/worker/src/worker.js` + `docs/data-contracts.md`. Run the tests in `test/` (`node --test test/*.test.mjs`). The `*.e2e.mjs` ones need a local relay: `node test/start-test-relay.mjs` (wrangler dev with a test-only entry that stubs `bearerIsRoomOwner`, because room bootstrap is Cognito-owner-only) and the browser ones also need `puppeteer-core` (`PUPPETEER_CORE=<path>`), not in package.json.
- Website (marketing/portal/admin) change: matching `website/*.html` + `website/*.js`, plus any shared CSS (e.g. `website/theme-logo.css`) — remember the CSP constraint above (no inline `onclick`)

## Useful Workflows

- Before editing data, check `src/schema.js` for validation and migration behavior.
- Before adding UI behavior, identify whether it affects operator, live, or both.
- Before shipping a change, run the app and inspect the logs for the touched flow.
- Band-comm server/store logic (`src/band-comm/*.js`) has no Electron dependency and can be exercised directly with plain `node` scripts (spin up `createStore`/`createCommServer` against a temp directory) — faster than round-tripping through the full app for server-side changes.

## Constraints To Keep In Mind

- **Renderer hardening (main.js, top of file):** every `ipcMain.handle` is wrapped to reject callers whose frame is not `index.html`/`live.html` loaded from `file://`; navigation/`window.open`/webview are blocked (external links only via `openExternalSafe`: `https:`/`mailto:`); Chromium permissions are deny-by-default (`ALLOWED_PERMISSIONS`). Both HTML files carry a CSP `<meta>` (no remote script/font/image, `connect-src` = self only — the renderer does no direct network I/O; network goes through main). File paths sent by the renderer are **not trusted**: `save-schedule-to-path` and `import-songs-from-file` only accept paths main already saw via a dialog / OS file-open (`approvedSchedulePaths`, `approvedSongImportPaths`). If you add a handler that takes a path, follow that pattern.
- **YouTube nhúng (thử nghiệm, v3.4.0)**: mục Schedule `type:'youtube'` (`ytId` 11 ký tự, `ytMode: 'video'|'audio'`). Chỉ chiếu từ nút **GO LIVE ở Screen Monitor** (các đường Go Live/Live/Enter/nhấp đúp bị chặn trong `goLiveFromPreview`/`liveCurrent`/`goLiveFromSlide`). Cả hai HTML có CSP `frame-src https://www.youtube-nocookie.com` (đúng một origin, iframe luôn `sandbox`); link/ID luôn qua `src/youtube-util.js` (allowlist host, ID sạch — không bao giờ ghép chuỗi người dùng vào URL); lệnh tới Live qua IPC `live-send-youtube` có allowlist; main gán `Referer` chỉ cho `youtube-nocookie.com` (nếu thiếu → lỗi 153). Chi tiết: `docs/data-contracts.md` (Schedule), tests: `node --test test/youtube-util.test.mjs test/youtube.e2e.mjs`.
- Operator Cognito tokens (`band-comm-operator.json`) are encrypted at rest with Electron `safeStorage`; `src/band-comm/operator-auth.js` stays Electron-free by taking an injected `secretBox`.

- `src/renderer/operator.js` is a monolith and contains most operator logic; `index.html` holds the markup and CSS. Tailwind scans both (`tailwind.config.js`).
- `live.html` depends on the `app-media://` protocol and the virtual canvas layout.
- Settings and library data are stored in the Electron `userData` directory, not in the project root.
- Bible XML sources may be cached per source file name.
- Kênh Band downstream transport is **WebSocket**, not SSE — Cloudflare Tunnel buffers long-lived streaming HTTP responses, so an SSE stream would silently never deliver operator→phone messages through a tunnel.
- Kênh Band has **no LAN exposure and no Cloudflare Tunnel** as of GĐ2 — `main.js` has no `cloudflared`/tunnel code at all any more. Both operator and phones connect outward over WebSocket to the Durable Object relay at `channel.worship-official.link`; room isolation is per-room via the Room Code, not per-installation via a private tunnel domain.
- `website/*.html` set a strict CSP (`script-src 'self'`, no `unsafe-inline`/nonce) — inline `onclick="..."` on dynamically-rendered elements fails silently (CSP violation, no visible error). Use delegated `addEventListener` + `data-*` attributes instead.
- `index.html`'s `#song-editor-modal` was redesigned (minimal, flat colors, same visual language as the Settings modal; no gradients). All its presentation lives in one `<style id="song-editor-redesign">` block scoped under `#song-editor-modal` — see `docs/ui-guidelines.md`. It always renders on a light surface (JS sets some inline colors assuming a light background). The old standalone `edit-song.html` no longer exists.
- The old leftover files `src/js/core.js`, `src/js/utils.js`, `src/css/styles.css` were deleted (nothing loaded them); renderer logic lives in `index.html`/`live.html`.
