# OVERLOAD AI Coaching API

## Current status

The Coach also supports consent-based programme generation. It sends only the selected goal, focus, weekly frequency, session duration, experience band, equipment list and split preference. The Worker allow-lists and bounds these fields, requires a structured programme response, and validates day and exercise limits. Generated drafts remain unsaved until the user explicitly saves them to the existing local programme library. No workout, food, recovery or measurement history is sent for this task.


The PWA now includes an optional Coach-screen AI review panel. It previews the exact compact summary snapshot, requires a fresh per-request consent checkbox after each preview, sends only the allow-listed weekly-review fields, uses a strict GitHub Pages origin allow-list and an IP-keyed Cloudflare rate limit, and renders returned model text as escaped text. The Worker enforces the request-size limit while streaming the body rather than buffering an oversized body first. The endpoint metadata points to the Worker hostname. The Worker uses exact-origin checks and per-IP rate limiting rather than Cloudflare Access browser cookies. The panel remains local-only and reports that it is disconnected in the meantime.


The deterministic browser coaching engine remains the offline baseline. Production AI requests use Cloudflare Workers AI through the `AI` binding, verified Supabase account tokens, an exact EXRTN origin allow-list and a hashed-IP D1 rate limit. No external provider API key is required.

## Security boundary

- The browser-to-Worker endpoint is public because iOS Safari blocks dependable third-party Cloudflare Access cookies between GitHub Pages and `workers.dev`. The Worker therefore enforces an exact `OVERLOAD_ALLOWED_ORIGIN` match and Cloudflare IP-keyed rate limiting (10 requests per minute). Origin checking is a browser boundary, not user authentication; non-browser clients can forge an Origin header, so provider spend limits and monitoring remain important.
- Provider credentials stay in Worker secrets; never place them in PWA JavaScript or local storage.
- A Cloudflare Rate Limiting binding named `AI_RATE_LIMITER` is mandatory. Limits are keyed by `cf-connecting-ip`; requests without an IP share a fallback bucket.
- Requests require an exact `OVERLOAD_ALLOWED_ORIGIN` match and are capped at 12 KB.
- `AI_ENABLED` defaults to false. The endpoint refuses requests until explicitly enabled.
- Only four bounded task types are accepted. The Worker builds a task-specific allow-listed context and drops unknown fields, free-form notes and raw food records.
- Explicit `consent: true` is required on every request. The client must show what data will be sent before asking for consent.
- Model output is parsed and validated; malformed output is rejected. Suggestions never write back into the user's programme or records.
- Provider errors and timeouts fail closed; no deterministic data is modified.

## Supported tasks

| Task | Minimal context |
|---|---|
| `weekly_review` | Up to eight session summaries, optional latest recovery scores and aggregate nutrition totals |
| `exercise_substitution` | Exercise name, training goal, equipment list and experience band |
| `programme_explanation` | Programme name, goal, weekly frequency and exercise names |
| `nutrition_pattern` | Aggregate averages, targets and logged-day count |
| `programme_generation` | Goal, focus, days per week, session duration, experience band, equipment list and split preference |

The request intentionally excludes user identifiers, exact body measurements, free-text recovery notes, individual food records, medical diagnoses and injury descriptions.

## API

`POST /v1/coach`

Headers:
- `Content-Type: application/json`
- Browser requests use a normal cross-origin HTTPS POST; no Access cookie or reusable bearer token is required.

Body:
```json
{
  "task": "weekly_review",
  "consent": true,
  "context": {
    "goal": "Build strength",
    "period": "Last 14 days",
    "workouts": [
      { "date": "2026-11-24", "label": "Upper", "workingSets": 18, "tonnageKg": 4200 }
    ],
    "recovery": { "date": "2026-11-24", "sleepHours": 6, "energy": 3, "stress": 2, "soreness": 2 },
    "nutrition": { "calories": 2800, "calorieTarget": 3000, "proteinGrams": 160, "proteinTargetGrams": 180 }
  }
}
```

Success returns a concise structured result with a title, summary, suggestions, data-used list, limitations and a non-medical disclaimer, plus provider token-usage counts when supplied. No programme, target or log changes are performed. Render model text as text (for example, with `textContent` or the app's escaping helper); never inject model output as raw HTML.

## Deployment configuration

1. Bind Cloudflare Workers AI as `AI` on the existing EXRTN production Worker.
2. Configure `AI_ENABLED=true`, `AI_MODEL=@cf/meta/llama-3.1-8b-instruct` and `EXRTN_ALLOWED_ORIGIN=https://exrtn.com`.
3. Keep `SYNC_DB` bound to the EXRTN billing database and provision `exrtn_ai_rate_limits` for hashed-IP rate limiting. No AI provider secret is needed.
4. Set the exact Worker URL in the PWA `meta[name="overload-ai-endpoint"]` value and add that exact HTTPS hostname to the `connect-src` directive in the PWA Content Security Policy. Do not use a broad wildcard. Keep the endpoint metadata blank until both changes are reviewed.
5. Do not put the GitHub Pages-hosted PWA behind a cross-site Access-cookie requirement. The public AI endpoint is protected by exact-origin checks, per-IP rate limiting, bounded task schemas and consent.
6. Keep the AI request cap at 10 requests per IP per minute and monitor Workers AI usage in Cloudflare.
7. Run tests, verify Access rejection, origin rejection, rate limiting and provider failure, then test with non-sensitive synthetic data.
8. Keep `AI_ENABLED=false` until the PWA consent UI and privacy notice are released and reviewed.

## Tests

Run from this directory:

`node --test test/worker.test.mjs`

These tests cover consent, allow-listed fields, size bounds, prompt task selection, output validation and origin enforcement. A separate integration test against a configured Cloudflare Access tenant and AI provider is still required.
