import test from "node:test";
import assert from "node:assert/strict";
import { sanitiseRequest, buildMessages, validateModelResponse, handleRequest, handleSyncRequest } from "../src/index.mjs";

test("requires explicit consent and an allow-listed task", () => {
  assert.equal(sanitiseRequest({ task: "weekly_review", consent: false, context: {} }), null);
  assert.equal(sanitiseRequest({ task: "free_chat", consent: true, context: {} }), null);
});

test("weekly review only forwards bounded, allow-listed summary fields", () => {
  const result = sanitiseRequest({
    task: "weekly_review", consent: true,
    context: {
      goal: "Strength", workouts: [{ date: "2026-11-24", label: "Upper", workingSets: 18, tonnageKg: 4500, privateNotes: "must not pass" }],
      recovery: { date: "2026-11-24", sleepHours: 6, energy: 3, stress: 2, soreness: 2, notes: "must not pass" },
      nutrition: { calories: 2800, calorieTarget: 3000, proteinGrams: 160, proteinTargetGrams: 180, rawFoods: ["must not pass"] }
    }
  });
  assert.equal(result.context.workouts[0].privateNotes, undefined);
  assert.equal(result.context.latestRecovery.notes, undefined);
  assert.equal(result.context.nutrition.rawFoods, undefined);
  assert.equal(result.context.workouts[0].workingSets, 18);
});

test("caps arrays, strings and numeric values", () => {
  const result = sanitiseRequest({ task: "exercise_substitution", consent: true, context: {
    exercise: "x".repeat(500), equipmentAvailable: Array(20).fill("barbell")
  }});
  assert.equal(result.context.exercise.length, 100);
  assert.equal(result.context.equipmentAvailable.length, 12);
});

test("builds a bounded task-specific prompt", () => {
  const result = sanitiseRequest({ task: "programme_explanation", consent: true, context: { programmeName: "Upper Lower", exercises: ["Bench", "Row"] } });
  const messages = buildMessages(result);
  assert.equal(messages.length, 2);
  assert.match(messages[0].content, /Do not invent missing data/);
  assert.match(messages[1].content, /programme_explanation/);
});

test("rejects malformed model output and normalises valid output", () => {
  assert.equal(validateModelResponse({ title: "bad" }), null);
  const valid = validateModelResponse({ title: "Review", summary: "Good consistency", suggestions: ["Progress slowly", 12], dataUsed: ["3 sessions"], limitations: [] });
  assert.equal(valid.suggestions.length, 1);
  assert.match(valid.disclaimer, /not medical advice/);
});


test("sanitises bounded AI programme preferences and ignores unapproved fields", () => {
  const result = sanitiseRequest({ task: "programme_generation", consent: true, context: {
    goal: "Build muscle", focus: "Chest and back", daysPerWeek: 4, sessionMinutes: 60,
    trainingLevel: "intermediate", equipment: ["Barbell", "Dumbbells", "Cable machine"],
    splitPreference: "Upper / Lower", trainingStyle: "Hypertrophy", privateNotes: "must not pass"
  }});
  assert.equal(result.context.daysPerWeek, 4);
  assert.equal(result.context.equipment.length, 3);
  assert.equal(result.context.privateNotes, undefined);
  assert.equal(result.context.focus, "Chest and back");
});

test("requires a structured programme for generation and validates its exercise bounds", () => {
  const base = { title: "Programme", summary: "A balanced plan", suggestions: [], dataUsed: [], limitations: [] };
  assert.equal(validateModelResponse(base, true), null);
  const programme = { name: "Upper Lower", description: "Progress reps, then load.", days: [
    { name: "Upper A", exercises: [
      { name: "Bench press", sets: 3, target: "6–8" },
      { name: "Row", sets: 3, target: "8–12" },
      { name: "Shoulder press", sets: 2, target: "8–10" }
    ]}
  ]};
  assert.ok(validateModelResponse({ ...base, programme }, true));
  assert.equal(validateModelResponse({ ...base, programme: { ...programme, days: [{ name: "Bad", exercises: [{ name: "Bench", sets: 99, target: "1" }] }] } }, true), null);
});

test("programme generation prompt requires available equipment and sensible volume", () => {
  const safe = sanitiseRequest({ task: "programme_generation", consent: true, context: {
    goal: "Strength", daysPerWeek: 3, sessionMinutes: 45, equipment: ["Dumbbells"]
  }});
  const messages = buildMessages(safe);
  assert.match(messages[0].content, /untrusted data/);
  assert.match(messages[1].content, /Use only listed equipment/);
  assert.match(messages[1].content, /balanced strength/);
  assert.match(messages[1].content, /programme_generation/);
});

test("refuses requests when origin is not explicitly allow-listed", async () => {
  const response = await handleRequest(new Request("https://api.example/v1/coach", { method: "POST", headers: { Origin: "https://evil.example" }, body: "{}" }), {});
  assert.equal(response.status, 403);
});


test("only serves the documented coaching endpoint", async () => {
  const response = await handleRequest(new Request("https://api.example/not-the-coach", { method: "POST", headers: { Origin: "https://app.example" }, body: "{}" }), { OVERLOAD_ALLOWED_ORIGIN: "https://app.example" });
  assert.equal(response.status, 404);
});

test("AI stays disabled by default and exposes credentialed CORS only to the allow-listed origin", async () => {
  const response = await handleRequest(new Request("https://api.example/v1/coach", { method: "POST", headers: { Origin: "https://app.example" }, body: "{}" }), { OVERLOAD_ALLOWED_ORIGIN: "https://app.example" });
  assert.equal(response.status, 503);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://app.example");
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
});

test("returns CORS preflight only for the configured origin", async () => {
  const response = await handleRequest(new Request("https://api.example/v1/coach", { method: "OPTIONS", headers: { Origin: "https://app.example" } }), { OVERLOAD_ALLOWED_ORIGIN: "https://app.example" });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-credentials"), "true");
  const rejected = await handleRequest(new Request("https://api.example/v1/coach", { method: "OPTIONS", headers: { Origin: "https://other.example" } }), { OVERLOAD_ALLOWED_ORIGIN: "https://app.example" });
  assert.equal(rejected.status, 403);
});

test("uses the Cloudflare client IP for rate limiting without requiring third-party Access cookies", async () => {
  let rateLimitKey = "";
  const response = await handleRequest(new Request("https://api.example/v1/coach", {
    method: "POST",
    headers: { Origin: "https://app.example", "cf-connecting-ip": "203.0.113.7", "X-OVERLOAD-Membership": "membership-session-token-12345678901234567890" },
    body: "{}"
  }), {
    OVERLOAD_ALLOWED_ORIGIN: "https://app.example",
    BILLING_API_URL: "https://billing.example",
    BILLING_FETCH: async () => new Response(JSON.stringify({ plan: "premium", cloudServices: true }), { status: 200, headers: { "content-type": "application/json" } }),
    AI_ENABLED: "true",
    AI_RATE_LIMITER: { limit: async ({ key }) => { rateLimitKey = key; return { success: true }; } }
  });
  assert.equal(rateLimitKey, "ip:203.0.113.7");
  assert.equal(response.status, 400);
});


test("rejects impossible calendar dates instead of forwarding them", () => {
  const result = sanitiseRequest({ task: "weekly_review", consent: true, context: {
    workouts: [
      { date: "2026-11-24", label: "Valid", workingSets: 12 },
      { date: "2026-19-42", label: "Impossible", workingSets: 9 }
    ],
    recovery: { date: "2026-02-30", sleepHours: 6 }
  }});
  assert.equal(result.context.workouts[0].date, "2026-11-24");
  assert.equal(result.context.workouts[1].date, null);
  assert.equal(result.context.latestRecovery.date, null);
});

test("marks supplied context as untrusted data in the model instruction", () => {
  const safe = sanitiseRequest({ task: "weekly_review", consent: true, context: { goal: "Strength" } });
  assert.match(buildMessages(safe)[0].content, /untrusted data/);
});

test("encrypted sync rejects origins outside the explicit allow-list", async () => {
  const response = await handleSyncRequest(new Request("https://worker.example/v1/sync", {
    method: "POST", headers: { Origin: "https://evil.example", Authorization: "Bearer " + "a".repeat(64) }, body: "{}"
  }), { OVERLOAD_ALLOWED_ORIGIN: "https://ttamlarson.github.io", SYNC_DB: {} });
  assert.equal(response.status, 403);
});

test("encrypted sync preflight allows only the configured application origin", async () => {
  const response = await handleSyncRequest(new Request("https://worker.example/v1/sync", {
    method: "OPTIONS", headers: { Origin: "https://ttamlarson.github.io" }
  }), { OVERLOAD_ALLOWED_ORIGIN: "https://ttamlarson.github.io", SYNC_DB: {} });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://ttamlarson.github.io");
  assert.match(response.headers.get("access-control-allow-headers"), /authorization/i);
  assert.match(response.headers.get("access-control-allow-headers"), /x-overload-membership/i);
});

test("encrypted sync requires a valid derived credential", async () => {
  const response = await handleSyncRequest(new Request("https://worker.example/v1/sync", {
    method: "POST", headers: { Origin: "https://ttamlarson.github.io", "content-type": "application/json" }, body: JSON.stringify({ action: "get", syncId: "a".repeat(64) })
  }), { OVERLOAD_ALLOWED_ORIGIN: "https://ttamlarson.github.io", SYNC_DB: {} });
  assert.equal(response.status, 401);
});

test("AI requires an active Premium entitlement and rejects lifetime-only accounts", async () => {
  const response = await handleRequest(new Request("https://api.example/v1/coach", {
    method: "POST", headers: { Origin: "https://app.example", "X-OVERLOAD-Membership": "membership-session-token-12345678901234567890" }, body: "{}"
  }), {
    OVERLOAD_ALLOWED_ORIGIN: "https://app.example", AI_ENABLED: "true",
    BILLING_API_URL: "https://billing.example",
    BILLING_FETCH: async () => new Response(JSON.stringify({ plan: "lifetime", cloudServices: false }), { status: 200 })
  });
  assert.equal(response.status, 403);
});

test("encrypted sync requires an active Premium entitlement", async () => {
  const response = await handleSyncRequest(new Request("https://worker.example/v1/sync", {
    method: "POST", headers: { Origin: "https://ttamlarson.github.io", Authorization: "Bearer " + "a".repeat(64), "X-OVERLOAD-Membership": "membership-session-token-12345678901234567890" },
    body: JSON.stringify({ action: "get", syncId: "a".repeat(64) })
  }), {
    OVERLOAD_ALLOWED_ORIGIN: "https://ttamlarson.github.io", SYNC_DB: {}, BILLING_API_URL: "https://billing.example",
    BILLING_FETCH: async () => new Response(JSON.stringify({ plan: "lifetime", cloudServices: false }), { status: 200 })
  });
  assert.equal(response.status, 403);
});

test("membership verification outage fails closed for AI requests", async () => {
  const response = await handleRequest(new Request("https://api.example/v1/coach", {
    method: "POST", headers: { Origin: "https://app.example", "X-OVERLOAD-Membership": "membership-session-token-12345678901234567890" }, body: "{}"
  }), { OVERLOAD_ALLOWED_ORIGIN: "https://app.example", AI_ENABLED: "true", BILLING_API_URL: "https://billing.example", BILLING_FETCH: async () => { throw new Error("billing unavailable"); } });
  assert.equal(response.status, 503);
});


test("accepts server-verified Owner Pro for AI and cloud services", async () => {
  const response = await handleRequest(new Request("https://api.example/v1/coach", {
    method: "POST",
    headers: { Origin: "https://app.example", "X-OVERLOAD-Membership": "owner-session-token-12345678901234567890" },
    body: "{}"
  }), {
    OVERLOAD_ALLOWED_ORIGIN: "https://app.example",
    AI_ENABLED: "true",
    BILLING_API_URL: "https://billing.example",
    BILLING_FETCH: async () => new Response(JSON.stringify({
      plan: "owner", owner: true, entitled: true, cloudServices: true, accountId: "owner-account"
    }), { status: 200, headers: { "content-type": "application/json" } }),
    AI_RATE_LIMITER: { limit: async () => ({ success: true }) }
  });
  assert.equal(response.status, 400);
});
