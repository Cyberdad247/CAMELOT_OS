# 1VIZIONRCRDS Lightweight Production Architecture

**Constraint:** $0 new infrastructure. Use existing VPS (162.35.107.134) + Next.js only.

## Overview

```
Internet
   │
   ▼
┌─────────────────────────────────────────────┐
│  VPS (162.35.107.134)                      │
│  RAM: 9.7GB total, 1.8GB used (plenty)     │
│  Disk: 195GB, 108GB free                   │
│                                             │
│  ┌─────────┐  ┌─────────┐  ┌────────────┐  │
│  │ nginx   │  │ pm2     │  │ Docker     │  │
│  │ :80/:443│  │ (apps)  │  │ (notebook) │  │
│  └────┬────┘  └────┬────┘  └─────┬──────┘  │
│       │            │             │          │
│       │   ┌────────┴────────┐    │          │
│       │   │                 │    │          │
│       ▼   ▼                 ▼    ▼          │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  │
│  │ 1VIZIONRCRDS │  │ Bifrost      │  │ Open Notebook│  │
│  │ Next.js      │  │ :3001        │  │ :5055        │  │
│  │ :3002 (pm2)  │  │ (song gen)   │  │ (data store) │  │
│  └──────────────┘  └──────────────┘  └──────────────┘  │
│       │                                                 │
│       │  ┌──────────────┐                               │
│       └─▶│ Hermes       │  (concierge chat)             │
│          │ :9119        │                               │
│          └──────────────┘                               │
│                                                         │
│  All app services bind to 127.0.0.1 only.               │
│  nginx is the only public-facing proxy.                  │
└─────────────────────────────────────────────┘
```

## Components

| Component | Port | Manager | Purpose |
|---|---|---|---|
| nginx | 80, 443 | systemd | Reverse proxy, TLS (existing sslip.io cert), security headers |
| 1VIZIONRCRDS (Next.js) | 3002 (localhost) | pm2 | App (SSR + API routes) |
| Bifrost | 3001 (localhost) | systemd (camelot-bifrost) | Song generation gateway |
| Hermes dashboard | 9119 (localhost) | systemd (hermes-dashboard) | Concierge chat API |
| Open Notebook | 5055 (localhost) | Docker (ovr-notebook) | Data store (notebooks, notes, artists, tracks) |
| SurrealDB | 8000 (localhost) | Docker (ovr-notebook) | Open Notebook backend DB |

## Data flow

1. User requests `https://162.35.107.134.sslip.io/vizion/` → nginx → Next.js :3002.
2. Next.js SSR renders page; API routes call:
   - Open Notebook (`http://127.0.0.1:5055`) for track/artist/album data.
   - Bifrost (`http://127.0.0.1:3001`) for song generation (Studio).
   - Hermes (`http://127.0.0.1:9119/v1`) for concierge chat.
3. Members media: served from VPS path (existing `/var/www/ovr-assets/` or members-media folder) via nginx alias or proxied through Next.js.
4. All secrets (API keys, passwords) are server-side env vars in `/srv/camelot/one-vizion-records/.env` (never in client bundle).

## Security boundaries

- App binds to `127.0.0.1:3002` only (pm2 fork mode, single instance).
- nginx adds security headers: X-Content-Type-Options, X-Frame-Options, Referrer-Policy, CSP (to be added).
- TLS via existing Let's Encrypt cert for `162.35.107.134.sslip.io`.
- Secrets in `.env` (gitignored). No secrets in `.next/static`.
- Memory limit: pm2 `max_memory_restart: 512M` (well under 4GB node ceiling).

## Resource budget

| Resource | Limit | Notes |
|---|---|---|
| App RAM | 512MB (pm2 restart) | Under 4GB node ceiling |
| VPS RAM total | 9.7GB | 1.8GB used; app adds ~200-400MB |
| VPS disk | 195GB | App build ~200MB; plenty free |
| Build RAM | 2GB (NODE_OPTIONS) | Under 4GB ceiling |

## No new services

- No new database (uses Open Notebook/SurrealDB).
- No new reverse proxy (uses existing nginx).
- No new process manager (uses existing pm2).
- No new monitoring (optional Uptime Kuma/Vigilant Vole via existing Docker).
- No new auth system (uses existing admin password + member access codes).

## Rollback

1. `pm2 delete one-vizion-records`
2. `rm -rf /srv/camelot/one-vizion-records`
3. Remove `/etc/nginx/sites-enabled/one-vizion-records.conf`
4. `nginx -t && systemctl reload nginx`
5. App is fully removed; existing services unaffected.

---

## Progressive Web Application (PWA)

### Current state
- Manifest: `public/booth/manifest.webmanifest` (booth/game-focused, scope `/`).
- Service worker: `public/sw.js` (booth/game shell cache only: `/booth/index.html`, `/club.html`, icons).
- Icons: `public/icon.png`, `public/apple-icon.png`, `public/favicon.ico`, booth icons.
- Next.js metadata in `src/app/layout.tsx` points manifest to `/booth/manifest.webmanifest`.
- No main-app offline caching; no Serwist integration yet.

### Installation support to maintain
1. **Manifest:** Keep existing booth manifest. Add a main-app manifest (`public/manifest.webmanifest`) for the full app (name, icons, theme_color, start_url `/`, display standalone). Update `layout.tsx` metadata to use main manifest (or keep booth manifest for game install).
2. **Service worker:** Keep existing `public/sw.js` for booth. Add Serwist (`@serwist/turbopack`) for main-app offline caching (precache app shell, runtime cache for API/images). Use Turbopack route (`app/serwist/[path]/route.ts`) since Next 16 defaults to Turbopack.
3. **Icons:** Ensure 192x192 and 512x512 PNG icons exist for installability. Add maskable icon.
4. **Offline page:** Add `/~offline` fallback page (Serwist `fallbacks` config).
5. **Install prompt:** Browser handles install via manifest. No custom install UI needed unless desired.
6. **Device support:** Android (Chrome), iOS (Safari, apple-touch-icon), desktop (Chrome/Edge). Test install on each.

### Constraints
- Do not break existing booth game install (keep `public/sw.js` and booth manifest).
- Serwist replaces/augments; do not remove booth SW.
- Preserve all existing assets, branding (Luxora Gold #D4AF37), and user progress (localStorage/game state).
- No new paid services.

### Tasks (mapped to DAG)
- T7 (G6): Audit PWA installability (manifest, icons, SW registration). Add Serwist for offline. Test install on Chrome/Edge/Safari.
- T4 (G3): Playwright tests for PWA (offline shell, manifest validity, SW registration).

### Verification
- Lighthouse PWA checks (installable, manifest valid, SW registered).
- Manual install on Android Chrome, iOS Safari, desktop Chrome.
- Offline test: load `/`, go offline, navigate to cached page, see offline fallback for uncached.

---

### Per-platform installation support

| Platform | Browser | Install method | Key requirements |
|---|---|---|---|
| Windows | Chrome / Edge | Address bar install icon or menu → "Install 1VIZION" | manifest with name, icons (192/512), display standalone, HTTPS. Edge also supports Windows taskbar pinning. |
| macOS | Chrome / Edge / Safari | Chrome: install icon in address bar. Safari: File → Add to Dock (macOS 14+). | Same manifest requirements. Safari needs `apple-touch-icon` (already present as `apple-icon.png`). |
| Android | Chrome | "Add to Home Screen" prompt or menu. | manifest with `display: standalone`, icons, `theme_color`. Chrome shows install banner if criteria met. |
| iOS | Safari | Share → "Add to Home Screen" | `apple-touch-icon` (180x180), `appleWebApp: { capable: true }` (already in layout.tsx), `viewport` meta. No install banner; manual only. |
| iPadOS | Safari | Share → "Add to Home Screen" | Same as iOS. iPadOS also supports `display: fullscreen` and split-view. Manifest `orientation: any` allows landscape. |

### Platform-specific notes
- **iOS/iPadOS:** No service worker push notifications (as of 2026, Safari supports web push on iOS 16.4+ for installed PWAs). Ensure `apple-touch-icon.png` is 180x180.
- **Windows/macOS:** Chrome/Edge install creates a standalone window with taskbar/dock icon. Ensure `icons` include 192 and 512 PNG.
- **Android:** Chrome install creates home screen icon. Ensure `maskable` icon for adaptive icons.
- **All platforms:** HTTPS required (existing sslip.io cert). Manifest `start_url` and `scope` must match deployed path (`/vizion/` or `/`).
- **Scope note:** If deployed at `/vizion/`, set manifest `start_url` and `scope` to `/vizion/` to avoid install scope issues.

---

## Device-Specific Installation Instructions (for users)

### Windows (Chrome or Edge)
1. Open the app URL in Chrome or Edge.
2. Click the install icon in the address bar (or Menu → "Install 1VIZION").
3. Confirm "Install". The app opens in its own window.
4. Pin to taskbar (optional): right-click the app icon in taskbar → "Pin to taskbar".

### macOS (Chrome, Edge, or Safari)
1. **Chrome/Edge:** Open the app URL. Click the install icon in the address bar. Confirm "Install". The app opens in its own window. Drag to Dock to pin.
2. **Safari (macOS 14+):** Open the app URL. Click File → "Add to Dock". The app appears in Dock.

### Android (Chrome)
1. Open the app URL in Chrome.
2. Tap the three-dot menu → "Add to Home screen" (or "Install app").
3. Tap "Install". The icon appears on the home screen.
4. Open from the home screen like a normal app.

### iOS (Safari)
1. Open the app URL in Safari.
2. Tap the Share button (square with arrow).
3. Scroll down and tap "Add to Home Screen".
4. Tap "Add". The icon appears on the home screen.
5. Open from the home screen. The app runs in full screen.

### iPadOS (Safari)
1. Open the app URL in Safari.
2. Tap the Share button (top toolbar).
3. Tap "Add to Home Screen".
4. Tap "Add". The icon appears on the home screen.
5. Open from the home screen. The app supports landscape and split view.

**Note:** Use Safari on iOS/iPadOS for install. Chrome on iOS cannot install PWAs the same way.

---

## Offline Gameplay

### Goal
Keep the Vizionville rhythm game playable offline after first load. Protect user progress.

### What works offline
- Booth/game shell: `/booth/index.html`, `/club.html`, `/booth/rig.js`, `/booth/live.js`, booth icons (already cached by `public/sw.js`).
- Game assets: cached on first load (service worker precache).
- User progress: stored in `localStorage` (scores, settings, streaks) — works offline by default.
- Song data: cached when user opens a track (runtime cache via Serwist).

### What does not work offline
- New song discovery from Open Notebook (needs network).
- Song generation (needs Bifrost/Hermes).
- Account sync / community features (needs network).
- Merch checkout (needs Stripe/network).

### Implementation
1. Keep existing booth SW (`public/sw.js`) for game shell caching.
2. Add Serwist runtime caching for:
   - Static assets: CacheFirst (JS, CSS, fonts, images).
   - API `/api/notebooks/*`: StaleWhileRevalidate (show cached data, refresh when online).
   - Other API routes: NetworkFirst with offline fallback.
3. Add offline fallback page (`/~offline`) for uncached routes.
4. Show a small "Offline mode" banner when `navigator.onLine === false`.
5. Queue writes (scores/progress) in localStorage; sync when back online (if sync endpoint exists).

### User progress protection
- Never clear localStorage on SW update.
- Version SW cache names (`ovr-booth-v6` already versioned).
- On SW update: delete only old cache versions, keep current.
- Test: play game offline, close tab, reopen offline — progress must remain.

### Verification
- Load game online → go offline → play a cached song → score saves locally.
- Reload while offline → game shell loads.
- Reconnect → no data loss.

---

## Offline Educational Content

### Goal
Make masterclasses, tutorials, and educational pages available offline after first visit.

### What to cache
- Educational page HTML (`/learn/*`, `/masterclasses/*`).
- Embedded media (images, audio clips, short videos) under 10MB each.
- Text transcripts and lesson notes (stored as JSON in Open Notebook or static files).

### Implementation
1. Serwist runtime cache: CacheFirst for educational pages and media.
2. Prefetch on first visit: when user opens a lesson, cache all its assets.
3. Offline indicator: show "Offline — last updated [date]" on cached lesson pages.
4. Do not cache large videos (>10MB) offline; show "Requires connection" placeholder.

### Storage limit
- Educational cache: max 50MB (IndexedDB or Cache API).
- Evict least-recently-used content when limit reached.

---

## Offline Merchandise Browsing

### Goal
Let users browse merch (products, images, prices) offline after first visit.

### What to cache
- Product catalog pages (`/club.html#shop`, product detail pages).
- Product images (thumbnails and main images).
- Prices and descriptions (static or cached API response).

### What does not work offline
- Checkout (needs Stripe/network).
- Cart sync (if any).
- Stock availability (may be stale offline).

### Implementation
1. Serwist runtime cache: StaleWhileRevalidate for product API routes.
2. CacheFirst for product images.
3. Show "Prices may have changed. Checkout requires connection." banner offline.
4. Disable "Buy" button when offline; show tooltip.

---

## Cached Public Assets

### What to cache (CacheFirst, long TTL)
- Fonts (Google Fonts or self-hosted).
- CSS/JS bundles (hashed filenames, immutable).
- Images: logos, icons, album art thumbnails.
- Favicon and app icons.
- Static JSON (track metadata, artist bios).

### Cache headers
- Hashed assets: `Cache-Control: public, max-age=31536000, immutable`.
- Unhashed assets: `Cache-Control: public, max-age=86400, stale-while-revalidate=604800`.
- HTML pages: `Cache-Control: no-cache` (revalidate every time, serve cached if offline).

### Serwist precache
- Precache app shell (HTML, CSS, JS, icons) on install.
- Runtime cache for images and API data.
- Do not precache large media (audio/video) — runtime cache only.

---

## Safe Cache Migrations

### Rules
1. Version every cache name: `ovr-booth-v6`, `ovr-main-v1`, etc.
2. On SW update: delete only caches with old version prefix.
3. Never delete `localStorage` or `IndexedDB` during cache migration.
4. Migrate user data (scores, settings) separately from asset caches.
5. Test migration: install v1, use app, update to v2, verify data intact.

### Migration checklist
- [ ] New SW version bumps cache name.
- [ ] Old caches deleted in `activate` event.
- [ ] User data (localStorage) untouched.
- [ ] Offline fallback still works after migration.
- [ ] No console errors during update.

---

## Responsive Layouts

### Breakpoints (Tailwind default)
- Mobile: < 640px (sm)
- Tablet: 640px–1024px (md–lg)
- Desktop: > 1024px (xl)

### Requirements
- All pages must work on 320px width (small phones).
- Touch targets: minimum 44x44px (iOS HIG).
- No horizontal scroll on any screen size.
- Images: use `next/image` with responsive `sizes`.
- Booth game: supports portrait and landscape (manifest `orientation: any`).
- Admin panel: desktop-first but usable on tablet.

### Testing
- Chrome DevTools responsive mode: 320px, 375px, 768px, 1024px, 1440px.
- Real device: iPhone SE (small), iPad, desktop.

---

## Low-Resource Mode

### Goal
Reduce CPU, memory, and network usage on low-end devices or slow connections.

### Triggers
- `navigator.deviceMemory < 4` (low RAM).
- `navigator.connection.saveData === true` (data saver mode).
- `navigator.connection.effectiveType` is `2g` or `3g`.
- User toggle in settings.

### Adaptations
- Reduce image quality (use `next/image` with lower `quality`).
- Disable animations (see Reduced-Motion Mode).
- Disable autoplay for audio/video.
- Limit concurrent fetches (1–2 at a time).
- Show text-only fallback for heavy media.
- Reduce canvas resolution for booth game (lower DPR).

### Implementation
- Detect in a React hook: `useLowResourceMode()`.
- Store preference in localStorage.
- Apply CSS class `low-resource` to root element.
- Conditionally render heavy components.

---

## Cache Exclusions (privacy and security)

### Never cache
- Private account data (user profiles, member codes, admin sessions).
- Payment information (Stripe tokens, card data, checkout sessions).
- Restricted media (members-only audio/video, gated content).
- API responses containing user-specific data (scores tied to user ID, personal settings).
- Authentication tokens or session cookies.

### How to enforce
1. Serwist route matching: exclude `/api/auth/*`, `/api/admin/*`, `/api/members/*`, `/api/stripe/*` from all caches.
2. Set `Cache-Control: no-store` on private API responses (server-side).
3. Use `NetworkOnly` strategy for excluded routes in Serwist.
4. Service worker `fetch` handler: skip caching if request has `Authorization` header.
5. Never store private data in Cache API or IndexedDB.

### Verification
- Open DevTools → Application → Cache Storage → confirm no private data cached.
- Test: log in, check network tab → private API responses have `Cache-Control: no-store`.
- Test: go offline → private pages show offline fallback, not stale data.

---

## Keyboard and Touch Controls

### Current state (booth game)
- Keyboard: A S D F J (5 pads), Space (Surge), P (pause), T (big screen), M (theme), E (Chart Studio).
- Touch: 5 on-screen pads with `touch-action: none`, 60px height, 4px margin.
- Safe area insets handled (`env(safe-area-inset-*)`).

### Requirements
- All interactive elements must be keyboard-accessible (Tab, Enter, Space).
- Touch targets: minimum 44x44px (current pads are 60px — OK).
- Focus indicators: visible outline on `:focus-visible` (already present).
- No keyboard traps (user can always Tab out of modals).
- Support both portrait and landscape on touch devices.
- Game controls work with screen readers (ARIA labels on pads).

### Testing
- Tab through all controls without mouse.
- Play game using only keyboard.
- Play game using only touch on a phone.
- Verify focus indicators visible.

---

## Epilepsy and Seizure Warning

### Current state (already implemented)
- Warning panel (`#photoGate`) shown before gameplay/animated stages.
- Unchecked checkbox (`#photoAck`) required; continue button disabled until checked.
- Consent is never stored; fresh acknowledgment required each session.
- All keyboard events blocked until `warningAccepted === true`.
- Animation loop (`requestAnimationFrame`) checks `warningAccepted` before rendering.

### Rules (must preserve)
1. Warning must appear before ANY gameplay or animated stage activation.
2. Checkbox must start unchecked (never pre-checked).
3. Consent must never be stored (no localStorage, no cookie, no server-side).
4. Fresh acknowledgment required for each new session or stage change.
5. All input (keyboard, touch, pointer) blocked until acknowledged.
6. Warning text must include: flashing lights, rapid movement, high-contrast patterns, seizure risk.
7. Do not add "Don't show again" option.
8. Do not auto-dismiss or time-out the warning.

### Verification
- Load game → warning appears → checkbox unchecked → continue disabled.
- Check box → continue enabled → click → game starts.
- Reload → warning appears again (not stored).
- Press keyboard before acknowledging → no input registered.

---

## 6. Vizionville Game

### Overview
Vizionville is a 5-pad rhythm game. Players hit notes as they reach the ring. Every 8 hits changes the tunnel. Streaks light up the city.

### Core features
- 5-pad rhythm gameplay (keys A S D F J or touch).
- 6 city districts (Sovereign City, December Boulevard, Celestial Cathedral, Royal District, North Pole Arena, Chaos Carnival).
- Song selection from Open Notebook or built-in beat.
- Difficulty levels: Relax, Chill, Normal, Hard.
- Speed: Auto, Slow, Medium, Fast.
- Timing offset calibration (±10ms buttons, calibrate by tapping).
- Practice mode (50%, 70%, 85% speed, section selection).
- No-fail mode (Normal/Hard).
- Surge (Space bar power-up).
- Pause (P), big screen (T), theme (M), Chart Studio (E).
- Export beatmap.
- Load custom .mp4 video (plays behind DJ, notes follow beat).
- District auto-tour (every 16 beats) or manual selection.
- Scenery modes: Vizionville, Still skyline, Classic.
- Passport (player progress across districts).

### Technical architecture
- Single HTML file (`public/booth/index.html`) with inline CSS and JS.
- Canvas-based rendering (WebGL or 2D).
- Audio via Web Audio API (Tone.js or native).
- Game state in `localStorage` (scores, settings, streaks, passport).
- Service worker caches game shell for offline play.
- No server-side game logic (client-only).

### Performance requirements
- 60 FPS on mid-range devices.
- Canvas resolution adapts to device (lower DPR in low-resource mode).
- Audio latency < 50ms (use AudioContext with low buffer size).
- Memory: game should not exceed 200MB.

### Accessibility
- Keyboard controls (already implemented).
- Reduced-motion mode disables particles/screen shake.
- High-contrast theme option (M key toggles).
- Focus indicators on all interactive elements.
- Epilepsy warning (mandatory, non-dismissable).

### Offline support
- Game shell cached by `public/sw.js` (booth-v6 cache).
- User progress in `localStorage` (works offline).
- Cached songs playable offline (if previously loaded).
- New song discovery requires network.

### Testing
- Play through a full song on each difficulty.
- Test keyboard and touch controls.
- Test offline play (cached song).
- Test epilepsy warning (fresh session, checkbox unchecked).
- Test reduced-motion mode.
- Test low-resource mode (throttle CPU in DevTools).
- Test on mobile (iOS Safari, Android Chrome).

### Preservation rules
- Do not remove or weaken epilepsy warning.
- Do not remove keyboard controls.
- Do not clear localStorage on update.
- Do not break offline play.
- Preserve all district/city visuals and branding (Luxora Gold).
- Keep Chart Studio (E) and export functionality.
- **Preserve simple five-pad rhythm mechanics** (A S D F J, 5 lanes, hit-at-ring timing). Do not add extra pads or complex combo systems that break the core loop.

### Expansion: Procedural city environments
- Generate city backgrounds procedurally per district (building shapes, neon signs, skyline silhouettes).
- Use seeded randomness (seed from song ID or district ID) so the same song produces the same city.
- Vary: building height, window patterns, color accents (keep Luxora Gold + district palette).
- Keep performance: draw to canvas, no DOM-heavy city elements.
- Cache generated city params in localStorage for offline replay.

### Expansion: Randomized roadway animations
- Roadway scrolls toward the player (tunnel effect already exists).
- Add randomized elements: lane markers, light streaks, passing cars, road signs.
- Seed randomization per song/section so it is repeatable.
- Tie animation intensity to difficulty and streak (more streak = more lights).
- Respect reduced-motion mode: disable roadway animations, keep static road.

### Expansion: Animated DJs
- Add a DJ character sprite/animation behind the pads (canvas or SVG).
- DJ reacts to gameplay: idle bob, hit reaction, miss reaction, surge animation.
- One DJ per district (6 DJs) with distinct style matching district theme.
- Animate with sprite sheets or CSS/canvas frame animation.
- Keep lightweight: max 512KB per DJ sprite sheet.
- Respect reduced-motion mode: show static DJ pose.

### Expansion: Avatar customization
- Player can choose avatar (skin tone, hair, outfit, accessories).
- Avatars appear in passport/profile and optionally in game HUD.
- Store avatar config in localStorage (JSON, < 2KB).
- Offer preset avatars (no upload required) to keep it simple and safe.
- No user-uploaded images in v1 (avoids moderation/storage cost).
- Offline: avatar works fully offline (localStorage).
- Future: unlock avatar items via streaks/achievements (no payment required).

### Expansion: Seasonal events
- Add time-based seasonal themes (December holidays, summer, Halloween, etc.).
- Detect current month/date on client; apply seasonal overlay (colors, decorations, weather).
- Seasonal events modify: city sky color, roadway decorations, DJ outfits, avatar accessories.
- No server-side event management; client-side date check only (zero infra).
- Events are cosmetic only; gameplay mechanics unchanged.
- Store "last seen event" in localStorage to show "New seasonal event!" badge once.
- All seasonal assets must be pre-cached in service worker (no runtime fetch needed).
- Respect reduced-motion mode: disable animated decorations.

### Expansion: Santa sleigh flyovers (December event)
- During December, Santa's sleigh flies across the top of the screen periodically (every 30-60 seconds).
- Sleigh is a simple sprite animation (2-3 frames, < 50KB).
- Sleigh drops gift boxes; collecting one grants a bonus (score multiplier, streak shield, or avatar item).
- Gift boxes fall along the roadway; player "catches" by hitting the pad under the gift.
- Sleigh flyover does not block gameplay or pause the game.
- Sleigh only appears in December (client-side date check).
- Disable in reduced-motion mode (show static sleigh icon instead).
- No new infra; all assets in service worker cache.

### Expansion: Perfect Surge mode
- "Perfect Surge" activates when player hits 8 consecutive perfect notes (no misses, no early/late).
- During Surge: score multiplier x2, visual tunnel intensifies, DJ performs special animation.
- Surge lasts 8 beats; if player misses during Surge, Surge ends.
- Surge meter shown in HUD (fills with consecutive perfects, resets on miss).
- Surge grants bonus points at end (based on notes hit during Surge).
- Keyboard: Space triggers Surge manually when meter is full (optional manual activation).
- Respect reduced-motion mode: disable tunnel intensification, keep score multiplier.
- Store best Surge streak in localStorage (passport).

### Expansion: Dynamic audience reactions
- Audience (crowd) reacts to gameplay in real time.
- Crowd cheers on streak milestones (8, 16, 32, 64 hits).
- Crowd boos on miss streak (3+ consecutive misses).
- Crowd waves during Surge.
- Crowd volume scales with streak (more streak = louder crowd).
- Crowd is canvas-drawn (simple particle/shape animation, not DOM).
- Respect reduced-motion mode: show static crowd, no wave animation.
- Audio: crowd SFX (cheer/boo) via Web Audio API, volume tied to streak.
- SFX files: pre-cached, < 100KB each.

### Expansion: Artist-themed districts
- Each of the 6 districts is themed after an artist (Sovereign City, December Boulevard, Celestial Cathedral, Royal District, North Pole Arena, Chaos Carnival).
- District theme affects: city color palette, building style, roadway texture, DJ outfit, sky color, ambient SFX.
- Districts unlock as player progresses (passport tracks which districts visited).
- Artist info panel: show artist name, bio snippet, and link to their catalog page when entering a district.
- District selection in overlay menu (already exists: `destination` dropdown).
- No server-side district data; district config is client-side JSON (< 5KB).
- Respect reduced-motion mode: disable district transition animations.

### Expansion: Collectibles
- Hidden collectibles appear during gameplay (stars, vinyl records, snowflakes, etc.).
- Collectibles spawn at random positions on the roadway; player collects by hitting the pad under the collectible.
- Collectibles are cosmetic only (no gameplay advantage) but track completion.
- Collectible types: common (frequent), rare (occasional), legendary (very rare).
- Collection progress stored in localStorage (passport).
- Collection gallery in passport (show collected items, missing items as silhouettes).
- Seasonal collectibles (Santa hat in December, etc.) only appear during their season.
- No payment required; all collectibles earned through gameplay.
- Respect reduced-motion mode: collectibles appear as static icons (no sparkle animation).

### Expansion: Leaderboards
- Global and per-district leaderboards (top 100 scores per song/difficulty).
- Local leaderboard (top 10 on device, works offline).
- Online leaderboard requires network; uses existing Open Notebook or simple JSON store.
- Data stored: player display name (or anonymous), score, accuracy, max combo, district, song, difficulty, date.
- No personal data stored (no email, no account required). Use a random player ID (localStorage).
- Anti-cheat: basic sanity checks (max score per song, max combo limits). No server-side game logic.
- Refresh: fetch on load, cache for 5 minutes (StaleWhileRevalidate).
- Offline: show local leaderboard only.
- Implementation: Next.js API route `POST /api/leaderboard` (submit) and `GET /api/leaderboard?song=X&difficulty=Y` (fetch). Store in Open Notebook (notebook "leaderboard") or a JSON file on VPS.
- No new infra; uses existing Open Notebook/SurrealDB or simple file.

### Expansion: Shareable challenges
- Player can generate a challenge link for a song + difficulty + target score.
- Challenge link format: `/play?song=X&difficulty=Y&target=Z&challenger=NAME`.
- Opening the link loads the game with that song/difficulty and shows target score to beat.
- Challenge results stored locally (did you beat it?).
- No server-side challenge storage needed (URL encodes all params).
- Optional: share to clipboard, social media, or QR code.
- Works fully offline (URL params only).

### Expansion: Weekly tournaments
- One featured song per week (client-side: week number determines song from a predefined list).
- Tournament leaderboard: global top scores for that week's song.
- Tournament resets every Monday 00:00 UTC (client-side week calculation).
- Rewards: avatar items or collectibles for top players (stored locally on claim).
- No server-side tournament management; week number + predefined song list is client-side.
- Tournament leaderboard uses same API as regular leaderboards (filtered by week).
- Offline: show local scores only; sync when online.
- No new infra; uses existing leaderboard API.

### Expansion: Community milestones
- Shared global goals (e.g., "1 million notes hit this week").
- Progress bar shown in game HUD and on home page.
- Milestones tracked via aggregated score submissions (no personal data).
- When milestone reached: unlock a global reward (new district, new avatar item, new song).
- Milestone progress stored in Open Notebook (single note per milestone).
- Client polls milestone progress every 5 minutes (StaleWhileRevalidate).
- Offline: show last cached milestone progress.
- No new infra; uses existing Open Notebook.

### Competitive gameplay: free and fair
- All gameplay features (5-pad rhythm, districts, collectibles, leaderboards) are free. No pay-to-win.
- No gameplay advantages purchasable with money.
- VIP membership (Section 7) grants cosmetic perks only (avatar items, themes, badges) — never gameplay advantages.
- Leaderboards include all players regardless of VIP status.
- Tournament rewards are cosmetic (avatar items, collectibles) — no score multipliers.
- Anti-cheat: basic sanity checks on submitted scores (max score, max combo limits).
- Report suspicious scores for manual review (admin panel).

### Realtime reactions: aggregated broadcast
- Audience reactions (cheers, boos) are aggregated client-side before any broadcast.
- Max 1 reaction event per second per client (throttle).
- If a realtime channel (WebSocket/SSE) is added later, aggregate reactions into 1-second buckets.
- Do not broadcast individual player actions; only aggregate counts.
- Default: no realtime channel (polling only, $0). Add WebSocket only if needed (Bifrost/Hermes could host).
- Prevent excessive broadcast traffic by design: polling every 5 min, not real-time.

---

## 7. VIP Membership

### Overview
VIP membership is a paid tier offering cosmetic perks and convenience features. It does not affect gameplay balance.

### Tiers
- **Free:** All gameplay, all districts, all songs, all collectibles earnable. Local leaderboard. Basic avatar presets.
- **VIP (paid):** Cosmetic perks + convenience features. Monthly or yearly subscription via Stripe.

### VIP perks (cosmetic only)
- Exclusive avatar items (outfits, accessories, effects).
- Exclusive DJ skins.
- Exclusive city themes (night mode, neon mode, etc.).
- VIP badge on leaderboards.
- Early access to new songs/districts (7 days before free users).
- Ad-free experience (if ads are added later).
- Priority support (email).

### What VIP does NOT include
- No score multipliers or gameplay advantages.
- No exclusive songs that affect competitive balance (early access only, not exclusive).
- No pay-to-win mechanics.

### Implementation
- Auth: existing admin/member code system. VIP status stored as a flag on the member record.
- Payment: Stripe Checkout (subscription). Webhook updates member VIP status.
- API routes: `POST /api/vip/checkout` (create Stripe session), `POST /api/vip/webhook` (update status).
- Member record: stored in Open Notebook or simple JSON on VPS. No new database.
- VIP check: client reads member status from API; applies cosmetic perks.
- Offline: VIP status cached in localStorage (refresh on reconnect).

### Constraints
- No new auth system (use existing member codes).
- No new database (use Open Notebook or JSON file).
- Stripe is optional ($0 until first subscriber; Stripe charges per transaction).
- All VIP features are cosmetic; gameplay remains free and fair.

### Testing
- VIP member sees exclusive avatar items.

---

## 8. Artists R Us (Creator Studio)

### Overview
Branded creator platform for AI music generation, audio prompting, songwriting, instrumental creation, authorized remixing, waveform editing, Voice Vault, music-to-video, storyboard creation, automated shot planning, character continuity, lip sync, timeline editing, FFmpeg rendering, export management.

### AI music generation
- Integrate ACE-Step where hardware and licensing permit (currently deferred: no GPU on VPS).
- Benchmark generation costs before enabling paid credits.
- Use existing Bifrost gateway for song generation (already deployed, port 3001).
- Atomic credit reservations: reserve credits before job, refund on failure.
- Job queue: use existing Bifrost queue or Bree (in-process) for job management.
- Usage tracking: log generation time, model used, credits consumed.
- Failure refunds: automatic credit return if generation fails.
- Worker isolation: AI generation runs in separate process (Bifrost), not in Next.js app.

### Creator tools
- Audio prompting: text-to-music via Bifrost.
- Songwriting: lyrics editor with AI suggestions.
- Instrumental creation: beat/instrumental generation.
- Authorized remixing: remix existing tracks with permission.
- Waveform editing: visual waveform editor (wavesurfer.js, BSD-3-Clause, safe to integrate).
- Voice Vault: performer voice models (see Section 9).
- Music-to-video: generate video from audio (FFmpeg rendering).
- Storyboard creation: scene planning for music videos.
- Automated shot planning: AI-assisted camera/scene suggestions.
- Character continuity: maintain character appearance across scenes.
- Lip synchronization: sync mouth movement to audio.
- Timeline editing: multi-track video timeline.
- FFmpeg rendering: server-side video render (FFmpeg 6.1.1 installed).
- Export management: download rendered videos in multiple formats.

### Constraints
- No GPU on VPS; ACE-Step deferred until GPU available.
- FFmpeg runs on-demand (nice, killed after job).
- All generation costs must be benchmarked before enabling paid credits.
- Use existing Bifrost for AI; do not duplicate.

---

## 9. Voice Vault and Live Take

### Overview
Performer identity verification, explicit voice-training consent, private vocal model storage, authorized usage records, commercial licensing, verifiable certificates, compensation tracking, revocation, performer matchmaking, contracted recording, AI demo-to-human-performance workflows.

### Requirements
- Performer identity verification: verify performer identity before voice model training.
- Explicit consent: written consent for voice training and commercial use.
- Private storage: voice models stored privately (not public, not shared without authorization).
- Usage records: log every use of a voice model (who, when, what, revenue).
- Licensing: commercial licensing agreements with performers.
- Certificates: verifiable licensing certificates (not guaranteed copyright ownership).
- Compensation: track payments to performers per use.
- Revocation: performers can revoke consent; model must be deleted.
- Matchmaking: connect performers with recording opportunities.
- Demo-to-human: AI-generated demo can be replaced by human performance.

### Constraints
- Never represent platform certificate as guaranteed copyright ownership.
- Voice models are private; no public access.
- Requires legal review before commercial voice licensing.
- No new infrastructure; store models on VPS disk, metadata in Open Notebook.

---

## 10. Vizion Academy

### Overview
Expand Creator Club into educational platform. Curriculum: audio prompt engineering, AI music royalty strategies, system prompting, Camelot-OS for everyone, AI music production, music video direction, digital entrepreneurship, responsible AI usage.

### Curriculum modules
1. Audio prompt engineering — how to write effective prompts for AI music.
2. AI music royalty strategies — understanding rights and revenue.
3. System prompting — advanced prompt techniques.
4. Camelot-OS for everyone — platform overview and usage.
5. AI music production — end-to-end music creation workflow.
6. Music video direction — planning and directing AI music videos.
7. Digital entrepreneurship — monetizing creative work.
8. Responsible AI usage — ethics, safety, and best practices.

### Implementation
- Interactive masterclasses: video + text + quiz.
- Learning paths: ordered modules with progress tracking.
- Assessments: quizzes after each module.
- Study groups: peer learning (community feature).
- Peer review: students review each other's work.
- Downloadable workbooks: PDF resources.
- Completion certificates: auto-generated on module completion.
- Instructor dashboards: track student progress.
- Learn-to-Earn: cosmetic rewards (avatar items, collectibles) for completing modules.
- Limited promotional Studio Credits: small credit grants for completing courses (subject to compute budget).

### Constraints
- No new infrastructure; content stored as static files + Open Notebook.
- Certificates are platform-issued (not accredited).
- Learn-to-Earn credits limited by compute budget (no unlimited free generation).

---

## 11. Monetization

### Overview
Modular revenue systems. Use Stripe test mode during development. Keep live payments disabled until explicitly authorized.

### Revenue streams
- Optional artist and label tips (Stripe Payment Intents).
- Digital cosmetics (avatar items, themes — via Stripe or in-app credits).
- Artist merchandise (print-on-demand integration).
- Creator memberships (monthly subscription).
- Studio memberships (higher tier with more generation credits).
- Generation credits (buy credits for AI music generation).
- Premium masterclasses (paid courses).
- Virtual concert passes (access to live events).
- Sponsored districts (brands sponsor a district).
- Voice licensing (license performer voice models).
- Performer marketplace commissions (platform takes % of performer bookings).

### Implementation requirements
- Stripe test mode during development.
- Verified webhooks (signature verification).
- Idempotency (prevent duplicate charges).
- Order history (user can view past orders).
- Entitlement restoration (restore access after payment).
- Refund processing (Stripe refunds + credit reversal).
- Reconciliation (daily check of payments vs. entitlements).
- Live payments disabled until explicitly authorized (G13 gate).

### Constraints
- No live payments without explicit user authorization.
- Stripe is optional ($0 until first transaction; Stripe charges per txn).
- All payment flows tested in sandbox first.

---

## 12. Marketing Automation

### Overview
Organic acquisition system. Generate marketing drafts for human review before publication. Do not require artificial engagement or violate platform policies.

### Channels
- YouTube (long-form + Shorts).
- Instagram (posts + Reels).
- Facebook (posts + groups).
- VIP newsletters (email).
- Shareable game scorecards (social sharing).
- Artist competitions (community events).
- Weekly chart countdowns (automated content).
- Referral campaigns (invite friends).
- Keyword-triggered responses (permitted APIs only).

### Campaign keywords
PLAY, VIP, CREATE, VOICE, BATTLE, CHARTS, SING, REMIX, BACKSTAGE

### Implementation
- Content generation: AI drafts (via Bifrost/Hermes) for human review.
- Scheduling: manual or cron-based posting (no auto-publish without review).
- Analytics: track engagement (Umami optional, deferred — needs Postgres).
- Referral tracking: unique referral codes per user.
- No artificial engagement (no bots, no fake views).
- No platform policy violations.

### Constraints
- All marketing content requires human review before publication.
- No automated posting without approval.
- No new infrastructure; use existing services.

---

## 13. Camelot-OS Agent Orchestration

### Overview
Discover existing agent capabilities and assign compatible responsibilities. Use existing OpenAI-compatible gateways, MCP, REST APIs, Open Notebook, Redis and Qdrant only where available.

### Agent assignments
- Merlin: Architecture and dependency planning.
- Anya: DAG orchestration and synchronization.
- Sir Helios: Infrastructure and deployment.
- Sir Chester Godfrey: Music intelligence and creative production.
- Sir Alex: Financial modeling and optimization.
- Sir Constantine: Governance, safety and compliance.

### Constraints
- Do not duplicate existing services.
- Use existing gateways (Bifrost, Hermes) for AI.
- Use existing storage (Open Notebook, Redis if available).
- All agent coordination is orchestration-level; no new infra.

---

## 14. Testing and Validation

### Test suite
- Dependency audits (npm audit).
- Lint (Biome, 0 errors).
- TypeScript checks (tsc --noEmit, 0 errors).
- Unit tests (Vitest).
- Integration tests (API routes + services).
- Playwright browser testing (E2E, offline, PWA).
- PWA offline tests (service worker, cache, offline fallback).
- Authentication isolation tests (admin/member separation).
- Payment sandbox tests (Stripe test mode).
- Credit ledger tests (atomic reservations, refunds).
- Accessibility testing (keyboard, screen reader, reduced motion).
- Controlled load testing (concurrent users).
- Backup restoration testing (restore from backup, verify).
- Production build verification (npm run build on VPS Node 22).
- Local HTTP smoke tests (curl all routes, check 200).

### Rules
- Inspect and resolve existing lint errors without disabling validation rules.
- Do not mark tasks complete without verifiable evidence.
- Run tests in isolation (not monorepo workspace mode).

---

## 15. Revert-Base Safety Protocol

### Before consequential changes
1. Record current commit SHA.
2. Create a dedicated implementation branch.
3. Preserve existing environment configurations.
4. Back up affected data.
5. Generate reversible migrations.
6. Establish recovery checkpoints.

### Never (without authorization)
- Expose secrets.
- Overwrite unrelated work.
- Purchase resources.
- Activate live billing.
- Publish external content.
- Change public DNS.
- Promote production without authorization.

---

## 16. Required Deliverables

### Files to generate
- /architecture/DAG.json (machine-readable DAG)
- /architecture/DAG.mmd (Mermaid diagram)
- /architecture/DAG.svg (visual diagram)
- /orchestration/vizion.py (unified CLI)
- /orchestration/tasks/ (task definitions)
- /orchestration/state/ (execution state)
- /deployment/docker-compose.yml
- /deployment/Caddyfile (optional, if Caddy adopted)
- /deployment/bootstrap.sh
- /deployment/rollback.sh
- /database/migrations/ (if DB changes)
- /integrations/ (integration configs)
- /workers/ (worker scripts)
- /tests/ (test files)
- /monitoring/ (monitoring configs)
- /marketing/ (marketing drafts)
- /documentation/IMPLEMENTATION.md
- /documentation/PRODUCTION_GATES.md
- /documentation/CAMELOT_HANDOFF.md
- /documentation/RESOURCE_BUDGET.md
- /documentation/MONETIZATION.md
- /documentation/OPEN_SOURCE_LICENSES.md
- .env.example
- README.md

### Unified CLI
```
python3 vizion.py discover
python3 vizion.py plan all
python3 vizion.py run verify
python3 vizion.py run infrastructure
python3 vizion.py run membership
python3 vizion.py run gameplay
python3 vizion.py run academy
python3 vizion.py run commerce
python3 vizion.py run studio
python3 vizion.py run marketing
python3 vizion.py run staging
python3 vizion.py status all
python3 vizion.py resume
python3 vizion.py rollback
```

---

## 17. Execution Directive

### Status
- Discovery: COMPLETE (G0 passed).
- G1 (merge): APPROVED pending execution.
- G2-G14: Pending approval.

### Next executable command
After G1 approval: merge review branch, run typecheck + lint + audit, record evidence.

### Distinguish
- **Implemented:** G0 (VPS verify + rollback tag).
- **Documented:** Architecture, OSS evaluation, security, PWA, game expansions, VIP, studio, academy, monetization, marketing, agent orchestration, testing, safety, deliverables.
- **Pending:** G1-G14 execution (code changes, build, deploy).
- **Verified production:** None yet (no production deploy).

**Additional operating costs:** $0 (all using existing VPS resources).
- Non-VIP member does not see VIP items.
- VIP badge appears on leaderboard.
- Early access: VIP sees new content 7 days before free.
- Payment flow: Stripe Checkout → webhook → VIP status updated.
- Cancel subscription → VIP status removed (grace period: end of billing cycle).

### Individual verified accounts
- Members can verify their account (email or member code) to link progress to a persistent identity.
- Verification is optional; anonymous play works without an account.
- Verified accounts enable: cross-device sync, VIP membership, leaderboard identity.
- Verification method: member code (existing) or email link (no new auth system; use existing member code + optional email).
- No OAuth or third-party auth providers (keep it simple, $0).
- Account data stored in Open Notebook or JSON file (no new database).

### Free VIP Passport
- Every player (free or VIP) gets a "Passport" — a persistent profile page.
- Passport shows: avatar, districts visited, collectibles, best scores, streaks, tournaments played, seasonal badges.
- Passport is public (shareable link) but contains no personal data (display name + game stats only).
- Free users get basic passport; VIP users get enhanced passport (custom background, animated avatar, stats charts).
- Passport works offline (cached in localStorage + service worker).
- Shareable passport link: `/passport?player=ID` (read-only, no auth needed to view).

### Persistent profiles
- Player profile persists across sessions via localStorage (offline) and syncs to server when online.
- Profile data: avatar config, settings, scores, collectibles, passport, VIP status, preferences.
- Sync strategy: client sends profile diff to server on reconnect; server merges (last-write-wins for simplicity).
- No conflict resolution beyond last-write-wins (acceptable for game data).
- Profile size limit: 50KB (localStorage + server).
- Offline: full profile available locally; no data loss.
- Cross-device: verified account syncs profile between devices (same player ID).

### Cross-device progress
- Verified players can access their progress on any device by logging in with member code.
- Progress syncs on login: download server profile → merge with local → upload merged.
- Conflict resolution: server profile wins if newer timestamp; local wins if newer.
- Unverified players: progress stays on device (no sync).
- No real-time sync; sync on login and on reconnect.
- Works with existing infrastructure (Open Notebook or JSON file).

---

## Reduced-Motion Mode

### Goal
Respect user preference for reduced motion (accessibility).

### Detection
- CSS: `@media (prefers-reduced-motion: reduce)`.
- JS: `window.matchMedia('(prefers-reduced-motion: reduce)').matches`.

### Adaptations
- Disable Framer Motion animations (set `transition: { duration: 0 }`).
- Disable parallax, scroll-driven animations.
- Disable booth game particle effects and screen shake.
- Use instant transitions instead of animated ones.
- Keep functional animations (loading spinners) but reduce to opacity-only.

### Implementation
- Global CSS: `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; } }`.
- React: `const prefersReducedMotion = useReducedMotion()` from Framer Motion.
- Respect `prefers-reduced-motion` in all animation components.

### Testing
- Enable "Reduce motion" in OS settings → verify no animations.
- Toggle in browser DevTools → Rendering → "Emulate CSS media feature prefers-reduced-motion".

---

## Automated Backups (using existing infrastructure)

### What to back up
- App code + build: `/srv/camelot/one-vizion-records/` (excluding node_modules, .next).
- App env: `/srv/camelot/one-vizion-records/.env` (secrets — store encrypted or in a separate secure location).
- Open Notebook data: Docker volume `notebook_data` (in `/opt/ovr-notebook/` or Docker volume).
- SurrealDB data: Docker volume `surreal_data`.
- Nginx config: `/etc/nginx/sites-enabled/`.
- pm2 dump: `pm2 save` (already in `/root/.pm2/dump.pm2`).

### How (no new tools)
- Use a cron job on the VPS running `tar` + `rsync` to a backup directory on the same VPS (or Tailscale peer).
- Schedule: daily at 02:00 UTC.
- Retention: keep last 7 daily backups; delete older.
- Cron entry:
```
0 2 * * * /usr/local/bin/ovr-backup.sh >> /var/log/ovr-backup.log 2>&1
```
- Backup script (`/usr/local/bin/ovr-backup.sh`):
```bash
#!/bin/bash
set -e
DATE=$(date +%Y%m%d)
DEST=/var/backups/ovr/$DATE
mkdir -p $DEST
# App (code + env, no node_modules/.next)
tar --exclude='node_modules' --exclude='.next' -czf $DEST/app.tar.gz -C /srv/camelot one-vizion-records
tar -czf $DEST/nginx.tar.gz -C /etc/nginx sites-enabled
# Open Notebook + SurrealDB Docker volumes
docker run --rm -v notebook_data:/data -v $DEST:/backup alpine tar -czf /backup/notebook_data.tar.gz -C /data .
docker run --rm -v surreal_data:/data -v $DEST:/backup alpine tar -czf /backup/surreal_data.tar.gz -C /data .
# pm2 dump
pm2 save
cp /root/.pm2/dump.pm2 $DEST/
# Retention: keep 7 days
find /var/backups/ovr -maxdepth 1 -type d -mtime +7 -exec rm -rf {} +
echo "Backup done: $DEST"
```
- Backup to Tailscale peer (optional): add `rsync -az $DEST/ tailscale-peer:/backups/ovr/$DATE/` for off-site copy.

### Restore procedure
1. Stop services: `pm2 stop one-vizion-records`, `docker compose down` (open notebook).
2. Extract app: `tar -xzf app.tar.gz -C /srv/camelot/`.
3. Restore env: ensure `.env` is in place.
4. Restore Docker volumes: extract tarballs into volumes.
5. Restart: `docker compose up -d`, `pm2 start one-vizion-records`.
6. Verify: `curl http://127.0.0.1:3002/` and `curl http://127.0.0.1:5055/health`.

---

## Resource Budgets (measured capacity)

VPS measured capacity: 9.7GB RAM, 195GB disk, ~2-4 vCPU. Existing usage: 1.8GB RAM. Available: ~7.9GB RAM, 108GB disk.

### CPU budget
| Workload | CPU limit | Enforcement |
|---|---|---|
| Next.js app (pm2) | 1 vCPU (50% of 2 vCPU) | pm2 `max_cpu_restart` not set; rely on Node single-thread. For heavy routes, use worker threads or offload to Bifrost. |
| Bifrost (song gen) | 1 vCPU | Already managed by camelot-bifrost service. |
| Open Notebook | 0.5 vCPU | Docker CPU limit: `--cpus=0.5` |
| AI compute (ACE-Step, etc.) | 0 (deferred) | No GPU; AI runs on Bifrost/Hermes via existing services. Do not run AI models on this VPS. |
| FFmpeg workers | 0.5 vCPU (on demand) | Run with `nice -n 10` and `cpulimit` if needed. Process one job at a time. |

### Memory budget
| Workload | Memory limit | Enforcement |
|---|---|---|
| Next.js app | 512MB | pm2 `max_memory_restart: '512M'` |
| Bifrost | 1GB (existing) | Managed by camelot-bifrost. |
| Open Notebook | 1GB | Docker `--memory=1g` |
| SurrealDB | 512MB | Docker `--memory=512m` |
| Hermes | 512MB (existing) | Managed by hermes-dashboard. |
| FFmpeg workers | 1GB (on demand) | Kill after each job; do not keep resident. |
| **Total** | ~3.5GB | Under 8GB server ceiling; leaves 6GB+ free. |

### Storage budget
| Item | Limit | Notes |
|---|---|---|
| App code + build | 500MB | Next.js build ~200MB; node_modules ~150MB. |
| Open Notebook data | 10GB | Notebooks, notes, artists, tracks. Monitor growth. |
| SurrealDB data | 5GB | Backend DB for Open Notebook. |
| Backups (7 days) | 5GB | ~700MB/day estimated. |
| Logs | 2GB | Rotate via logrotate (pm2, nginx, Docker). |
| **Total** | ~22.5GB | Under 108GB free. |

### Bandwidth budget
| Traffic type | Limit | Enforcement |
|---|---|---|
| Public HTTP/HTTPS | No hard limit (VPS provider) | nginx rate limiting: `limit_req_zone` (e.g., 10 req/s per IP for API routes). |
| API routes | 10 req/s per IP | nginx `limit_req` on `/vizion/api/`. |
| Static assets | Cached 7 days | nginx `Cache-Control: public, max-age=604800`. |
| Members media | Streamed, not cached | Serve via nginx alias with range support. |

### Concurrency budget
| Resource | Limit | Enforcement |
|---|---|---|
| Next.js SSR connections | 100 concurrent | Node.js default; pm2 single instance. Increase instances only if needed (max 2). |
| API route handlers | 50 concurrent | Next.js serverless-style; queue if exceeded. |
| Bifrost song gen | 2 concurrent jobs | Bifrost internal queue; do not exceed. |
| FFmpeg | 1 job at a time | Queue jobs; kill if > 5 min. |
| Database (SurrealDB) | 50 connections | Open Notebook manages connections. |

### Gameplay protection from AI workloads
- AI song generation (Bifrost) runs on separate service (port 3001) with its own memory limit.
- AI concierge (Hermes) runs on separate service (port 9119).
- Neither AI service shares memory or CPU with the Next.js app process.
- If AI load spikes, pm2 restarts only the app (not AI services) and vice versa.
- nginx can rate-limit AI-heavy API routes (`/vizion/api/studio/*`, `/vizion/api/concierge/*`) separately.
- FFmpeg workers run with `nice` and are killed after each job; they never run resident.
- No AI model runs directly on this VPS (ACE-Step deferred — needs GPU).

---

## Health Monitoring (using existing infrastructure)

### Layer 1: App-level health endpoint
- Add `GET /api/health` to Next.js returning `{ status: 'ok', timestamp }` (200).
- Also verify downstream deps: Open Notebook (`/health`), Bifrost (`/health`), Hermes (`/api/health`).
- Return 503 if any critical dep is down.

### Layer 2: pm2 process monitoring
- pm2 auto-restarts on crash (`max_memory_restart: 512M`, `autorestart: true`).
- Commands: `pm2 status`, `pm2 logs one-vizion-records`, `pm2 monit`.
- Logs to `/root/.pm2/logs/` (existing pm2 log location).

### Layer 3: nginx health check
- nginx returns 502 if app is down (visible in access logs).
- Use `nginx -t` before reload to prevent bad config.

### Layer 4: Optional external monitoring (Docker, $0)
- **Option A (recommended):** Vigilant Vole (Rust, ~20MB Docker) — lighter than Uptime Kuma.
- **Option B:** Uptime Kuma (Node, ~200MB Docker) — more mature, 90+ notifications.
- Either runs on existing Docker, port 3010 (localhost), behind nginx.
- Monitors: app `/api/health`, Open Notebook `/health`, Bifrost `/health`, Hermes `/api/health`.
- Alerts via Telegram/Discord/email (existing notification channels).

### Layer 5: Tailscale remote access
- Admin monitoring via Tailscale mesh (already active, 9 nodes).
- Restrict `/vizion/admin` and monitoring UI to Tailscale IPs (100.x.x.x).

### Monitoring checklist (no new infra)
1. `/api/health` endpoint in Next.js (code change, T6).
2. pm2 restart policy + memory limit (T5).
3. nginx health headers + 502 handling (T7).
4. Optional: Docker monitoring container (T15, G14).
5. Tailscale admin restriction (optional hardening).

---

## Infrastructure Component Decisions

Each requested component evaluated against verified VPS state ($0 budget).

| Component | Available on VPS? | Decision | Notes |
|---|---|---|---|
| Docker | Yes (Open Notebook uses it) | Use for optional monitoring (Uptime Kuma/Vigilant Vole) | Already running; no new install |
| Existing reverse proxy (nginx) | Yes (active, sslip.io cert) | Keep nginx as edge proxy | Do not replace with Caddy |
| Caddy | No (not installed) | Defer | nginx works; Caddy only if real domain added |
| Cloudflare | No (cloudflared not installed) | Defer | No tunnel needed; nginx + TLS sufficient |
| Supabase auth | No (not installed) | Defer | App has working admin/member auth; Supabase = rewrite + new infra |
| PostgreSQL | No (not installed) | Defer | Open Notebook uses SurrealDB; no Postgres needed |
| pg-boss | No (needs Postgres) | Defer | No async job workload; if needed, use Bree (in-process) or Pidgey (SQLite) |
| Private Tailscale admin | Yes (tailscaled active, 9 nodes) | Use for admin access only | Admin routes restricted to Tailscale IPs (100.x.x.x) via nginx allow/deny |
| GitHub-based deployment | No (no self-hosted runner) | Use git pull + rsync via SSH | No runner needed; deploy via SSH script (existing pattern) |
| FFmpeg workers | Yes (ffmpeg 6.1.1 installed) | Use for audio processing if needed | Already installed; no new infra |
| Separate AI compute workers | No (no GPU on VPS) | Defer | Bifrost/Hermes handle AI via existing services; ACE-Step needs GPU (deferred) |

### Tailscale admin restriction (optional hardening)
Add to nginx app route:
```
location /vizion/admin {
    allow 100.0.0.0/8;   # Tailscale CGNAT range
    deny all;
    proxy_pass http://127.0.0.1:3002;
}
```
This restricts admin panel to Tailscale mesh only. No new infra.

### Deployment method
Use existing SSH + rsync pattern (same as Open Notebook/Bifrost deploy). No GitHub Actions runner needed. Deploy script:
```
rsync -az --exclude node_modules --exclude .next --exclude .git apps/one-vizion-records/ root@VPS:/tmp/ovr-build/
ssh VPS 'cd /tmp/ovr-build && npm ci && npm run build && rsync -az /tmp/ovr-build/ /srv/camelot/one-vizion-records/ && pm2 restart one-vizion-records'
```