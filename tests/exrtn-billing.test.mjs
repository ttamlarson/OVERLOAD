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
