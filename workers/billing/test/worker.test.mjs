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
