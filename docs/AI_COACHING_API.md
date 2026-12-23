# OVERLOAD AI Coaching API

## Current status

The Coach also supports consent-based programme generation. It sends only the selected goal, focus, weekly frequency, session duration, experience band, equipment list and split preference. The Worker allow-lists and bounds these fields, requires a structured programme response, and validates day and exercise limits. Generated drafts remain unsaved until the user explicitly saves them to the existing local programme library. No workout, food, recovery or measurement history is sent for this task.


The PWA now includes an optional Coach-screen AI review panel. It previews the exact compact summary snapshot, requires a fresh per-request consent checkbox after each preview, sends only the allow-listed weekly-review fields, uses the exact EXRTN production origin allow-list and a hashed-IP D1 rate limit, and renders returned model text as escaped text. The Worker enforces the request-size limit while streaming the body rather than buffering an oversized body first. The endpoint metadata points to the production Worker. The Worker uses exact-origin checks, Supabase JWT verification and hashed-IP D1 rate limiting rather than Cloudflare Access browser cookies. The panel is connected to the production Worker. Every cloud request still requires fresh consent and a verified signed-in EXRTN account.


The deterministic browser coaching engine remains the offline baseline. Production AI requests use Cloudflare Workers AI through the `AI` binding, verified Supabase account tokens, an exact EXRTN origin allow-list and a hashed-IP D1 rate limit. No external provider API key is required.

## Security boundary

- The browser-to-Worker endpoint is cross-origin on `workers.dev`; the Worker enforces an exact `EXRTN_ALLOWED_ORIGIN` match, a verified Supabase access token and a hashed-IP D1 rate limit of 10 requests per minute. Origin checking is not authentication; the signed account token is the authorization boundary.
- Production inference uses the Cloudflare Workers AI binding. No third-party provider key is stored in the Worker or browser.
- The D1 table `exrtn_ai_rate_limits` stores a short-lived hash of the client IP and minute bucket; raw IP addresses are not stored in this table.
- Requests require an exact `EXRTN_ALLOWED_ORIGIN` match and are capped at 12 KB.
- `AI_ENABLED` is true on the production Worker; new or staging deployments should default it to false until their bindings and privacy controls are configured.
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
- Browser requests use a cross-origin HTTPS POST with `Authorization: Bearer <Supabase access token>`. Cloudflare Access cookies are not required.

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
4. Set the exact production Worker URL in the PWA `meta[name="overload-ai-endpoint"]` value and allow that exact HTTPS hostname in the PWA Content Security Policy `connect-src`. Do not use a broad wildcard.
5. Do not put the PWA behind a cross-site Access-cookie requirement. The endpoint uses exact-origin checks, verified account tokens, bounded task schemas and fresh consent.
6. Keep the AI request cap at 10 requests per IP per minute and monitor Workers AI usage in Cloudflare.
7. Run tests, verify Access rejection, origin rejection, rate limiting and provider failure, then test with non-sensitive synthetic data.
8. Keep `AI_ENABLED=false` in staging; production is enabled with the consent UI and privacy notice deployed.

## Tests

Run from this directory:

`node --test test/worker.test.mjs`

These tests cover consent, allow-listed fields, size bounds, prompt task selection, output validation and origin enforcement. A separate integration test against a configured Cloudflare Access tenant and AI provider is still required.
