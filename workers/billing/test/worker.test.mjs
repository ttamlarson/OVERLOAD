import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.mjs";

test("billing health endpoint reports setup state without leaking secrets", async () => {
  const response = await worker.fetch(new Request("https://billing.example/health"), {});
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);
  assert.equal(body.service, "overload-billing");
  assert.equal(body.mode, "billing-setup-required");
});

test("rejects unexpected browser origins", async () => {
  const response = await worker.fetch(new Request("https://billing.example/v1/account/me", {
    headers: { Origin: "https://attacker.example" }
  }), {});
  assert.equal(response.status, 403);
});

test("answers preflight for the approved app origin", async () => {
  const response = await worker.fetch(new Request("https://billing.example/v1/account/me", {
    method: "OPTIONS", headers: { Origin: "https://ttamlarson.github.io" }
  }), {});
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("access-control-allow-origin"), "https://ttamlarson.github.io");
});

test("protects entitlement and billing endpoints without a session", async () => {
  const entitlement = await worker.fetch(new Request("https://billing.example/v1/entitlement"), {});
  assert.equal(entitlement.status, 401);
  const checkout = await worker.fetch(new Request("https://billing.example/v1/billing/checkout", { method: "POST" }), {});
  assert.equal(checkout.status, 401);
});

test("returns a JSON 404 for unknown routes", async () => {
  const response = await worker.fetch(new Request("https://billing.example/nope"), {});
  assert.equal(response.status, 404);
});


const webhookSecret = "test_webhook_secret_for_overload";
async function signedWebhook(event) {
  const timestamp = Math.floor(Date.now() / 1000);
  const raw = JSON.stringify(event);
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(webhookSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(timestamp + "." + raw));
  const signature = [...new Uint8Array(mac)].map(byte => byte.toString(16).padStart(2, "0")).join("");
  return new Request("https://billing.example/v1/billing/webhook", {
    method: "POST",
    headers: { "Stripe-Signature": `t=${timestamp},v1=${signature}` },
    body: raw
  });
}
function fakeBillingDb(processedAt = null) {
  const statements = [];
  return {
    statements,
    prepare(sql) {
      const query = { sql, values: [] };
      statements.push(query);
      return {
        bind(...values) { query.values = values; return this; },
        async first() { return processedAt ? { processed_at: processedAt } : null; },
        async run() { return { success: true, meta: { changes: 1 } }; }
      };
    }
  };
}

test("grants lifetime entitlement only for a paid lifetime checkout", async () => {
  const db = fakeBillingDb();
  const event = {
    id: "evt_lifetime_paid_test", type: "checkout.session.completed",
    data: { object: {
      id: "cs_lifetime_test", customer: "cus_lifetime_test",
      client_reference_id: "account-lifetime-test",
      mode: "payment", payment_status: "paid",
      metadata: { account_id: "account-lifetime-test", plan: "lifetime" }
    } }
  };
  const response = await worker.fetch(await signedWebhook(event), {
    BILLING_DB: db, STRIPE_WEBHOOK_SECRET: webhookSecret
  });
  assert.equal(response.status, 200);
  assert.ok(db.statements.some(row => row.sql.includes("SET plan='lifetime'") && row.values.includes("account-lifetime-test")));
});

test("subscription lifecycle SQL preserves an existing lifetime plan", async () => {
  const db = fakeBillingDb();
  const event = {
    id: "evt_subscription_cancel_test", type: "customer.subscription.deleted",
    data: { object: { id: "sub_test", customer: "cus_lifetime_test", status: "canceled" } }
  };
  const response = await worker.fetch(await signedWebhook(event), {
    BILLING_DB: db, STRIPE_WEBHOOK_SECRET: webhookSecret
  });
  assert.equal(response.status, 200);
  assert.ok(db.statements.some(row => row.sql.includes("CASE WHEN plan='lifetime' THEN 'lifetime' ELSE ? END")));
  assert.ok(db.statements.some(row => row.sql.includes("billing_events") && row.sql.startsWith("UPDATE")));
});

test("a full refund revokes lifetime entitlement only", async () => {
  const db = fakeBillingDb();
  const event = {
    id: "evt_lifetime_refund_test", type: "charge.refunded",
    data: { object: { id: "ch_lifetime_test", customer: "cus_lifetime_test", refunded: true } }
  };
  const response = await worker.fetch(await signedWebhook(event), {
    BILLING_DB: db, STRIPE_WEBHOOK_SECRET: webhookSecret
  });
  assert.equal(response.status, 200);
  const refund = db.statements.find(row => row.sql.includes("SET plan='free'"));
  assert.ok(refund);
  assert.match(refund.sql, /AND plan='lifetime'/);
  assert.deepEqual(refund.values, ["cus_lifetime_test"]);
});


test("rejects an invalid Stripe signature before touching billing data", async () => {
  const db = fakeBillingDb();
  const response = await worker.fetch(new Request("https://billing.example/v1/billing/webhook", {
    method: "POST",
    headers: { "Stripe-Signature": "t=1,v1=invalid" },
    body: JSON.stringify({ id: "evt_bad_signature", type: "charge.refunded", data: { object: {} } })
  }), { BILLING_DB: db, STRIPE_WEBHOOK_SECRET: webhookSecret });
  assert.equal(response.status, 400);
  assert.equal(db.statements.length, 0);
});

test("acknowledges an already processed Stripe event without applying it twice", async () => {
  const db = fakeBillingDb("2026-12-05T00:00:00.000Z");
  const event = {
    id: "evt_duplicate_refund_test", type: "charge.refunded",
    data: { object: { id: "ch_duplicate_test", customer: "cus_lifetime_test", refunded: true } }
  };
  const response = await worker.fetch(await signedWebhook(event), {
    BILLING_DB: db, STRIPE_WEBHOOK_SECRET: webhookSecret
  });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { received: true, duplicate: true });
  assert.equal(db.statements.length, 1);
});


test("grants paid lifetime checkout even when Stripe omits a customer ID", async () => {
  const db = fakeBillingDb();
  const event = {
    id: "evt_lifetime_without_customer_test", type: "checkout.session.completed",
    data: { object: {
      id: "cs_lifetime_without_customer",
      client_reference_id: "account-lifetime-no-customer",
      mode: "payment", payment_status: "paid",
      metadata: { account_id: "account-lifetime-no-customer", plan: "lifetime" }
    } }
  };
  const response = await worker.fetch(await signedWebhook(event), {
    BILLING_DB: db, STRIPE_WEBHOOK_SECRET: webhookSecret
  });
  assert.equal(response.status, 200);
  assert.ok(db.statements.some(row =>
    row.sql.includes("SET plan='lifetime'") &&
    row.values.includes("account-lifetime-no-customer")
  ));
  assert.equal(db.statements.some(row => row.sql.includes("SET stripe_customer_id")), false);
});
