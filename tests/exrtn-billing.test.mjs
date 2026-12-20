import test from "node:test";
import assert from "node:assert/strict";
import { handleBillingRequest, verifyUserToken } from "../workers/ai-coach/src/billing.mjs";

test("billing status rejects requests without a Supabase bearer token", async () => {
  const request = new Request("https://worker.example/v1/billing/status", {
    method: "GET", headers: { origin: "https://ttamlarson.github.io" }
  });
  const response = await handleBillingRequest(request, {
    EXRTN_ALLOWED_ORIGIN: "https://ttamlarson.github.io",
    SYNC_DB: {}
  });
  assert.equal(response.status, 401);
});

test("billing status rejects a malformed bearer token", async () => {
  const request = new Request("https://worker.example/v1/billing/status", {
    method: "GET",
    headers: { origin: "https://ttamlarson.github.io", authorization: "Bearer not-a-jwt" }
  });
  const response = await handleBillingRequest(request, {
    EXRTN_ALLOWED_ORIGIN: "https://ttamlarson.github.io",
    SYNC_DB: {}
  });
  assert.equal(response.status, 401);
});

test("Stripe webhook requires a valid signature even without an Origin header", async () => {
  const request = new Request("https://worker.example/v1/billing/webhook", {
    method: "POST", body: JSON.stringify({ id: "evt_fake", type: "checkout.session.completed", data: { object: {} } })
  });
  const response = await handleBillingRequest(request, { STRIPE_WEBHOOK_SECRET: "whsec_test" });
  assert.equal(response.status, 400);
});

test("Supabase JWT verifier rejects malformed tokens", async () => {
  assert.equal(await verifyUserToken("invalid", { SUPABASE_URL: "https://example.supabase.co" }), null);
});


test("signed malformed webhook payload returns a clean 400 without browser CORS state", async () => {
  const { createHmac } = await import("node:crypto");
  const secret = "whsec_test";
  const raw = "{";
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");
  const request = new Request("https://worker.example/v1/billing/webhook", {
    method: "POST", body: raw, headers: { "stripe-signature": `t=${timestamp},v1=${signature}` }
  });
  const response = await handleBillingRequest(request, { STRIPE_WEBHOOK_SECRET: secret, SYNC_DB: {} });
  assert.equal(response.status, 400);
  assert.deepEqual(await response.json(), { error: "Invalid event" });
});

test("signed checkout webhook fails closed when the Stripe API secret is missing", async () => {
  const { createHmac } = await import("node:crypto");
  const secret = "whsec_test";
  const raw = JSON.stringify({ id: "evt_test", type: "checkout.session.completed", data: { object: {
    mode: "subscription", subscription: "sub_test", client_reference_id: "user_test", customer: "cus_test"
  } } });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(`${timestamp}.${raw}`).digest("hex");
  const request = new Request("https://worker.example/v1/billing/webhook", {
    method: "POST", body: raw, headers: { "stripe-signature": `t=${timestamp},v1=${signature}` }
  });
  const response = await handleBillingRequest(request, { STRIPE_WEBHOOK_SECRET: secret, SYNC_DB: { prepare() { return { bind() { return this; }, async first() { return null; } }; } } });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "Stripe API credentials unavailable" });
});


test("owner entitlement is recognised only from signed Supabase app_metadata", async () => {
  const { generateKeyPairSync, sign } = await import("node:crypto");
  const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
  const jwk = publicKey.export({ format: "jwk" });
  const enc = value => Buffer.from(JSON.stringify(value)).toString("base64url");
  const header = enc({ alg: "RS256", kid: "owner-test-key" });
  const payload = enc({ iss: "https://example.supabase.co/auth/v1", aud: "authenticated", sub: "owner-user", exp: Math.floor(Date.now()/1000)+300, app_metadata: { exrtn_owner: true, exrtn_entitlement: "lifetime" } });
  const unsigned = header + "." + payload;
  const token = unsigned + "." + sign("RSA-SHA256", Buffer.from(unsigned), privateKey).toString("base64url");
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [{ ...jwk, kid: "owner-test-key", use: "sig", alg: "RS256" }] }), { status: 200, headers: { "content-type": "application/json" } });
  try {
    const user = await verifyUserToken(token, { SUPABASE_URL: "https://example.supabase.co" });
    assert.equal(user?.isOwner, true);
    const response = await handleBillingRequest(new Request("https://worker.example/v1/billing/status", { headers: { origin: "https://exrtn-preview.pages.dev", authorization: "Bearer " + token } }), { EXRTN_ALLOWED_ORIGIN: "https://exrtn-preview.pages.dev", SUPABASE_URL: "https://example.supabase.co" });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { plan: "owner", isOwner: true, entitlement: "lifetime", subscription: null });
  } finally { globalThis.fetch = originalFetch; }
});
