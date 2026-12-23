# OVERLOAD Performance Systems

**BUILT THROUGH REPETITION. ENGINEERED TO PERFORM.**

OVERLOAD is a performance training system for tracking training, nutrition, progress and recovery.

## Product roadmap

See [docs/PLATFORM_ROADMAP.md](docs/PLATFORM_ROADMAP.md) for the product delivery plan, [docs/COMMERCIAL_READINESS_PLAN.md](docs/COMMERCIAL_READINESS_PLAN.md) for the commercial launch plan, and [docs/AI_COACHING_API.md](docs/AI_COACHING_API.md) for the privacy-first AI coaching service design.

## Coaching and workout intelligence (5.14.5)

The Coach workspace combines recent recovery check-ins, rolling workout frequency and same-day nutrition logs into transparent suggestions. The Training workspace includes a Workout Load Map with front/back muscle views for the current session or rolling seven-day completed/logged sets. Exercise-to-muscle estimates are transparent and deterministic; unknown exercises remain unmapped rather than guessed. These features are training aids, not medical assessments. Engines are isolated in `coach-engine.js` and `muscle-map.js` and covered by Node tests. The Coach screen includes an optional AI review panel. It previews the compact weekly summary, excludes stale/future recovery check-ins, requires fresh consent for each request, validates structured AI output and displays the data-used context. The browser client sends no raw food entries, recovery notes or measurements. The production endpoint is connected to the EXRTN Worker. It uses Cloudflare Workers AI, verified Supabase account tokens, explicit per-request consent, an exact `https://exrtn.com` origin check and hashed-IP D1 rate limiting. AI coaching requires an active subscription or the verified lifetime-owner entitlement; no external AI provider key is required.

## Deploy to GitHub Pages

1. Keep the application files in the repository root.
2. Deploy using the existing GitHub Pages workflow or the existing branch deployment configuration.
3. Check the Actions tab and Pages settings for the published URL.

## Add OVERLOAD to iPhone

1. Open the deployed Pages URL in Safari.
2. Tap **Share → Add to Home Screen**.
3. Confirm the name **OVERLOAD**, then tap **Add**.
4. If an older previous app shortcut is installed, remove that shortcut and add OVERLOAD again after deployment.

## Data and backups

The app keeps its existing local storage key and data model, and now adds optional client-side encrypted cloud backup and cross-device sync. In **Settings → Encrypted cloud sync**, generate a recovery key on the primary device, save it privately, and use it to connect other devices. The browser encrypts records before upload; the Worker stores ciphertext chunks in Cloudflare D1. Sync uses revision checks to prevent silent overwrites, retains 20 previous cloud revisions, and creates recent local IndexedDB snapshots. The recovery key is required to decrypt data on a new device and is never included in portable JSON exports. Keep using **Settings → Backup & restore → Export JSON backup** as an independent safety copy. See [docs/ENCRYPTED_SYNC.md](docs/ENCRYPTED_SYNC.md) for pairing, conflict and recovery details. Do not clear Safari website data or change the site's origin if you need to retain existing local records.

## Files

- `index.html` — complete app
- `manifest.webmanifest` — OVERLOAD PWA name, launch behavior and icon declarations
- `sw.js` — service worker and offline app-shell cache
- `backup-validation.js` — bounded backup schema validation
- `sync-client.js` — client-side encryption, local snapshots and cross-device sync
- `ai-coach-client.js` — consent-gated, minimized AI review client
- `apple-touch-icon.png` — iPhone Home Screen icon
- `overload-mark.svg` — PWA/browser icon
- `workers/ai-coach/` — privacy-first AI coaching Worker source and tests
- `.github/workflows/deploy-pages.yml` — GitHub Pages deployment workflow

