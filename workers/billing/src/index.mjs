// OVERLOAD account and billing API. Keep all payment secrets server-side.
const enc = new TextEncoder();
const ORIGIN = "https://ttamlarson.github.io";
const json = (data, status = 200, origin = ORIGIN) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": origin,
    "access-control-allow-methods": "GET,POST,OPTIONS",
    "access-control-allow-headers": "Content-Type,Authorization",
    "vary": "Origin"
  }
});
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const hex = bytes => [...new Uint8Array(bytes)].map(x => x.toString(16).padStart(2, "0")).join("");
async function digest(value) { return b64(await crypto.subtle.digest("SHA-256", enc.encode(value))); }
async function hashPassword(password, salt = b64(crypto.getRandomValues(new Uint8Array(16)))) {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: enc.encode(salt), iterations: 210000, hash: "SHA-256" }, key, 256);
  return { salt, hash: b64(bits) };
}
function equal(a, b) { if (a.length !== b.length) return false; let v = 0; for (let i = 0; i < a.length; i++) v |= a.charCodeAt(i) ^ b.charCodeAt(i); return v === 0; }
function token() { return b64(crypto.getRandomValues(new Uint8Array(32))); }
async function body(request) { try { return await request.json(); } catch { return null; } }
function isOwner(user, env) {
  const configured = String(env.OWNER_ACCOUNT_EMAIL || "").trim().toLowerCase();
  return !!configured && String(user?.email || "").trim().toLowerCase() === configured;
}
function effectivePlan(user, env) { return isOwner(user, env) ? "owner" : (user?.plan || "free"); }
async function account(request, env) {
  const header = request.headers.get("Authorization") || "";
  const raw = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (raw.length < 30 || raw.length > 200) return null;
  return env.BILLING_DB.prepare("SELECT a.id,a.email,a.plan,a.stripe_customer_id,a.email_verified_at FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token_hash=? AND s.expires_at>?")
    .bind(await digest(raw), new Date().toISOString()).first();
}
async function createSession(env, accountId) {
  const raw = token();
  await env.BILLING_DB.prepare("INSERT INTO sessions(id,account_id,token_hash,expires_at) VALUES(?,?,?,?)")
    .bind(crypto.randomUUID(), accountId, await digest(raw), new Date(Date.now() + 30 * 86400000).toISOString()).run();
  return raw;
}
async function stripe(secret, path, method = "GET", data = null) {
  const response = await fetch("https://api.stripe.com/v1/" + path, {
    method,
    headers: { authorization: "Bearer " + secret, ...(data ? { "content-type": "application/x-www-form-urlencoded" } : {}) },
    body: data
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.error?.message || "Payment provider request failed.");
  return result;
}
async function checkout(request, env, user) {
  if (isOwner(user, env)) return json({ error: "Owner Pro is permanently unlocked. No purchase is required." }, 403);
  if (!user.email_verified_at) return json({ error: 'Verify your email address before starting a paid membership.' }, 403);
  const b = await body(request), interval = String(b?.interval || 'monthly');
  const price = interval === 'annual' ? env.STRIPE_PRICE_ID_ANNUAL : interval === 'lifetime' ? env.STRIPE_PRICE_ID_LIFETIME : (env.STRIPE_PRICE_ID_MONTHLY || env.STRIPE_PRICE_ID);
  if (!env.STRIPE_SECRET_KEY || !price || !['monthly','annual','lifetime'].includes(interval)) return json({ error: 'Payment credentials and the selected plan price are not configured.' }, 503);
  const form = new URLSearchParams();
  form.set('mode', interval === 'lifetime' ? 'payment' : 'subscription');
  form.set('line_items[0][price]', price); form.set('line_items[0][quantity]', '1');
  form.set('success_url', ORIGIN + '/OVERLOAD/?billing=success'); form.set('cancel_url', ORIGIN + '/OVERLOAD/?billing=cancelled');
  if (!user.stripe_customer_id) form.set('customer_email', user.email);
  form.set('client_reference_id', user.id); form.set('metadata[account_id]', user.id);
  form.set('metadata[plan]', interval === 'lifetime' ? 'lifetime' : 'premium');
  if (interval !== 'lifetime') form.set('subscription_data[metadata][account_id]', user.id);
  if (user.stripe_customer_id) form.set('customer', user.stripe_customer_id);
  try { const session = await stripe(env.STRIPE_SECRET_KEY, 'checkout/sessions', 'POST', form); return json({ url: session.url }); }
  catch (error) { console.error('OVERLOAD checkout error', String(error?.message || error)); return json({ error: 'Could not start secure checkout.' }, 502); }
}
async function portal(request, env, user) {
  if (isOwner(user, env)) return json({ error: "Owner Pro does not have a paid subscription to manage." }, 403);
  if (!env.STRIPE_SECRET_KEY) return json({ error: "Billing portal is not configured." }, 503);
  if (!user.stripe_customer_id) return json({ error: "No billing customer is linked to this account." }, 404);
  try {
    const form = new URLSearchParams({ customer: user.stripe_customer_id, return_url: ORIGIN + "/OVERLOAD/" });
    const session = await stripe(env.STRIPE_SECRET_KEY, "billing_portal/sessions", "POST", form);
    return json({ url: session.url });
  } catch (error) { console.error("OVERLOAD portal error", String(error?.message || error)); return json({ error: "Could not open billing management." }, 502); }
}
async function sendMail(env, to, subject, link, label, expires) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return false;
  const html = "<p>Use the secure link below to continue.</p><p><a href=\"" + link + "\">" + label + "</a></p><p>This link expires in " + expires + ".</p><p>If you did not request this, you can ignore this email.</p>";
  const response = await fetch("https://api.resend.com/emails", { method: "POST", headers: { authorization: "Bearer " + env.RESEND_API_KEY, "content-type": "application/json" }, body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, html }) });
  return response.ok;
}
async function rateLimit(env, email, ipHash, max = 5) {
  const since = new Date(Date.now() - 15 * 60000).toISOString();
  const recent = await env.BILLING_DB.prepare("SELECT COUNT(*) AS total FROM account_login_attempts WHERE email=? AND ip_hash=? AND attempted_at>?").bind(email, ipHash, since).first();
  if (Number(recent?.total || 0) >= max) return false;
  await env.BILLING_DB.prepare("INSERT INTO account_login_attempts(id,email,ip_hash) VALUES(?,?,?)").bind(crypto.randomUUID(), email, ipHash).run();
  return true;
}
async function issueEmailToken(env, user, type) {
  const raw = token(), tokenHash = await digest(raw), expiresAt = new Date(Date.now() + (type === "verify" ? 24 * 60 : 30) * 60000).toISOString();
  await env.BILLING_DB.prepare("DELETE FROM email_tokens WHERE account_id=? AND token_type=? AND used_at IS NULL").bind(user.id, type).run();
  await env.BILLING_DB.prepare("INSERT INTO email_tokens(id,account_id,token_hash,token_type,expires_at) VALUES(?,?,?,?,?)").bind(crypto.randomUUID(), user.id, tokenHash, type, expiresAt).run();
  const link = new URL(ORIGIN + "/OVERLOAD/");
  link.searchParams.set(type, raw);
  const sent = await sendMail(env, user.email, type === "verify" ? "Verify your OVERLOAD email" : "Reset your OVERLOAD password", link.toString(), type === "verify" ? "Verify email address" : "Reset password", type === "verify" ? "24 hours" : "30 minutes");
  if (!sent) throw new Error("Email delivery is not configured or the provider rejected the message.");
}
async function webhook(request, env) {
  if (!env.STRIPE_WEBHOOK_SECRET) return json({ error: "Webhook is not configured." }, 503);
  const raw = await request.text(), header = request.headers.get("Stripe-Signature") || "";
  const parts = Object.fromEntries(header.split(",").map(x => x.split("=", 2)));
  const timestamp = Number(parts.t), signature = parts.v1;
  if (!timestamp || !signature || Math.abs(Date.now() / 1000 - timestamp) > 300) return json({ error: "Invalid webhook signature." }, 400);
  const key = await crypto.subtle.importKey("raw", enc.encode(env.STRIPE_WEBHOOK_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = await crypto.subtle.sign("HMAC", key, enc.encode(timestamp + "." + raw));
  if (!equal(hex(mac), signature)) return json({ error: "Invalid webhook signature." }, 400);
  let event; try { event = JSON.parse(raw); } catch { return json({ error: "Invalid event." }, 400); }
  const prior = await env.BILLING_DB.prepare("SELECT processed_at FROM billing_events WHERE provider_event_id=?").bind(event.id).first();
  if (prior?.processed_at) return json({ received: true, duplicate: true });
  if (!prior) {
    try { await env.BILLING_DB.prepare("INSERT INTO billing_events(id,provider_event_id,event_type) VALUES(?,?,?)").bind(crypto.randomUUID(), event.id, event.type).run(); }
    catch (error) { console.error("OVERLOAD event insert failed", String(error?.message || error)); return json({ error: "Could not record event." }, 500); }
  }
  try {
    const object = event.data?.object || {};
    const customerId = typeof object.customer === "string" ? object.customer : object.customer?.id;
    if (event.type === "checkout.session.completed" && customerId) {
      const accountId = object.client_reference_id || object.metadata?.account_id;
      if (accountId) {
        await env.BILLING_DB.prepare("UPDATE accounts SET stripe_customer_id=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(customerId, accountId).run();
        if (object.mode === "payment" && object.metadata?.plan === "lifetime" && object.payment_status === "paid") await env.BILLING_DB.prepare("UPDATE accounts SET plan='lifetime',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(accountId).run();
        if (object.subscription && env.STRIPE_SECRET_KEY) {
          const sub = await stripe(env.STRIPE_SECRET_KEY, "subscriptions/" + object.subscription);
          const plan = ["active", "trialing"].includes(sub.status) ? "premium" : "free";
          await env.BILLING_DB.prepare("UPDATE accounts SET plan=?,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(plan, accountId).run();
        }
      }
    }
    if (["customer.subscription.created", "customer.subscription.updated", "customer.subscription.deleted"].includes(event.type) && customerId) {
      const plan = ["active", "trialing"].includes(object.status) && event.type !== "customer.subscription.deleted" ? "premium" : "free";
      await env.BILLING_DB.prepare("UPDATE accounts SET plan=?,updated_at=CURRENT_TIMESTAMP WHERE stripe_customer_id=?").bind(plan, customerId).run();
    }
    await env.BILLING_DB.prepare("UPDATE billing_events SET processed_at=CURRENT_TIMESTAMP WHERE provider_event_id=?").bind(event.id).run();
    return json({ received: true });
  } catch (error) { console.error("OVERLOAD webhook processing failed", String(error?.message || error)); return json({ error: "Event processing failed." }, 500); }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url), origin = request.headers.get("Origin") || "";
    if (origin && origin !== ORIGIN) return new Response("Forbidden origin", { status: 403 });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: { "access-control-allow-origin": ORIGIN, "access-control-allow-methods": "GET,POST,OPTIONS", "access-control-allow-headers": "Content-Type,Authorization", "access-control-max-age": "86400", vary: "Origin" } });
    if (url.pathname === "/health") return json({ ok: true, service: "overload-billing", mode: env.STRIPE_SECRET_KEY ? "billing-configured" : "billing-setup-required" });
    if (url.pathname === "/v1/billing/webhook" && request.method === "POST") return webhook(request, env);
    if (url.pathname === "/v1/account/register" && request.method === "POST") {
      const b = await body(request); if (!b) return json({ error: "Invalid request." }, 400);
      const email = String(b.email || "").trim().toLowerCase(), password = String(b.password || "");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: "Enter a valid email address." }, 400);
      if (password.length < 10 || password.length > 128) return json({ error: "Password must be 10–128 characters." }, 400);
      const id = crypto.randomUUID(), pw = await hashPassword(password);
      try {
        await env.BILLING_DB.prepare("INSERT INTO accounts(id,email,password_hash,password_salt) VALUES(?,?,?,?)").bind(id, email, pw.hash, pw.salt).run();
        const session = await createSession(env, id);
        return json({ ok: true, token: session, user: { id, email, plan: effectivePlan({ id, email, plan: "free" }, env) } }, 201);
      } catch (error) {
        if (/unique constraint/i.test(String(error?.message || error))) return json({ error: "An account with this email already exists." }, 409);
        console.error("OVERLOAD registration failed", String(error?.message || error)); return json({ error: "Could not create account." }, 500);
      }
    }
    if (url.pathname === "/v1/account/login" && request.method === "POST") {
      const b = await body(request); if (!b) return json({ error: "Invalid request." }, 400);
      const email = String(b.email || "").trim().toLowerCase(), password = String(b.password || "");
      const ipHash = await digest(request.headers.get("CF-Connecting-IP") || "unknown");
      const attempts = await env.BILLING_DB.prepare("SELECT COUNT(*) AS total FROM account_login_attempts WHERE email=? AND ip_hash=? AND attempted_at>?").bind(email, ipHash, new Date(Date.now() - 15 * 60000).toISOString()).first();
      if (Number(attempts?.total || 0) >= 10) return json({ error: "Too many attempts. Wait 15 minutes and try again." }, 429);
      const user = await env.BILLING_DB.prepare("SELECT id,email,password_hash,password_salt,plan FROM accounts WHERE email=?").bind(email).first();
      const candidate = user ? await hashPassword(password, user.password_salt) : null;
      if (!user || candidate.hash !== user.password_hash) {
        await env.BILLING_DB.prepare("INSERT INTO account_login_attempts(id,email,ip_hash) VALUES(?,?,?)").bind(crypto.randomUUID(), email, ipHash).run();
        return json({ error: "Email or password is incorrect." }, 401);
      }
      await env.BILLING_DB.prepare("DELETE FROM account_login_attempts WHERE email=? AND ip_hash=?").bind(email, ipHash).run();
      const session = await createSession(env, user.id);
      return json({ ok: true, token: session, user: { id: user.id, email: user.email, plan: effectivePlan(user, env) } });
    }
    if (url.pathname === "/v1/account/logout" && request.method === "POST") {
      const user = await account(request, env); if (!user) return json({ ok: true });
      const raw = (request.headers.get("Authorization") || "").slice(7);
      await env.BILLING_DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await digest(raw)).run();
      return json({ ok: true });
    }
    if (url.pathname === "/v1/account/me" && request.method === "GET") {
      const user = await account(request, env);
      return user ? json({ user: { id: user.id, email: user.email, plan: effectivePlan(user, env), owner: isOwner(user, env), email_verified: !!user.email_verified_at } }) : json({ user: null });
    }
    if (url.pathname === "/v1/account/send-verification" && request.method === "POST") {
      const user = await account(request, env); if (!user) return json({ error: "Sign in required." }, 401);
      if (user.email_verified_at) return json({ ok: true, message: "Your email is already verified." });
      const ipHash = await digest(request.headers.get("CF-Connecting-IP") || "unknown");
      if (!await rateLimit(env, user.email, ipHash, 5)) return json({ error: "Too many requests. Wait 15 minutes and try again." }, 429);
      try { await issueEmailToken(env, user, "verify"); return json({ ok: true, message: "Verification email sent. Check your inbox." }); }
      catch (error) { console.error("OVERLOAD verification email failed", String(error?.message || error)); return json({ error: "Email delivery is not configured. Contact support before using paid membership." }, 503); }
    }
    if (url.pathname === "/v1/account/verify-email" && request.method === "POST") {
      const b = await body(request), raw = String(b?.token || "");
      if (raw.length < 30 || raw.length > 200) return json({ error: "Invalid verification link." }, 400);
      const row = await env.BILLING_DB.prepare("SELECT id,account_id FROM email_tokens WHERE token_hash=? AND token_type='verify' AND used_at IS NULL AND expires_at>?").bind(await digest(raw), new Date().toISOString()).first();
      if (!row) return json({ error: "This verification link has expired or has already been used." }, 400);
      const result = await env.BILLING_DB.batch([
        env.BILLING_DB.prepare("UPDATE accounts SET email_verified_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND EXISTS(SELECT 1 FROM email_tokens WHERE id=? AND used_at IS NULL AND expires_at>?)").bind(row.account_id, row.id, new Date().toISOString()),
        env.BILLING_DB.prepare("UPDATE email_tokens SET used_at=CURRENT_TIMESTAMP WHERE id=? AND used_at IS NULL").bind(row.id)
      ]);
      return result[0].meta.changes ? json({ ok: true, message: "Email verified. You can now manage membership." }) : json({ error: "This verification link has already been used." }, 409);
    }
    if (url.pathname === "/v1/account/password-reset-request" && request.method === "POST") {
      const b = await body(request), email = String(b?.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return json({ error: "Enter a valid email address." }, 400);
      const ipHash = await digest(request.headers.get("CF-Connecting-IP") || "unknown");
      if (!await rateLimit(env, email, ipHash, 5)) return json({ error: "Too many requests. Wait 15 minutes and try again." }, 429);
      if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return json({ error: "Password recovery email is not configured yet." }, 503);
      const user = await env.BILLING_DB.prepare("SELECT id,email FROM accounts WHERE email=?").bind(email).first();
      if (user) {
        try { await issueEmailToken(env, user, "reset"); }
        catch (error) { console.error("OVERLOAD reset email failed", String(error?.message || error)); return json({ error: "Could not send recovery email." }, 502); }
      }
      return json({ ok: true, message: "If an account exists for that email, recovery instructions have been sent." });
    }
    if (url.pathname === "/v1/account/password-reset" && request.method === "POST") {
      const b = await body(request), raw = String(b?.token || ""), password = String(b?.password || "");
      if (raw.length < 30 || raw.length > 200 || password.length < 10 || password.length > 128) return json({ error: "The reset link or new password is invalid." }, 400);
      const row = await env.BILLING_DB.prepare("SELECT id,account_id FROM email_tokens WHERE token_hash=? AND token_type='reset' AND used_at IS NULL AND expires_at>?").bind(await digest(raw), new Date().toISOString()).first();
      if (!row) return json({ error: "This password reset link has expired or has already been used." }, 400);
      const pw = await hashPassword(password);
      const result = await env.BILLING_DB.batch([
        env.BILLING_DB.prepare("UPDATE accounts SET password_hash=?,password_salt=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND EXISTS(SELECT 1 FROM email_tokens WHERE id=? AND used_at IS NULL AND expires_at>?)").bind(pw.hash, pw.salt, row.account_id, row.id, new Date().toISOString()),
        env.BILLING_DB.prepare("UPDATE email_tokens SET used_at=CURRENT_TIMESTAMP WHERE id=? AND used_at IS NULL").bind(row.id),
        env.BILLING_DB.prepare("DELETE FROM sessions WHERE account_id=?").bind(row.account_id)
      ]);
      return result[0].meta.changes ? json({ ok: true, message: "Password updated. Please sign in again." }) : json({ error: "This reset link has already been used." }, 409);
    }
    if (url.pathname === "/v1/account/delete" && request.method === "POST") {
      const user = await account(request, env); if (!user) return json({ error: "Sign in required." }, 401);
      const b = await body(request); if (b?.confirmation !== "DELETE") return json({ error: "Type DELETE to confirm." }, 400);
      if (user.stripe_customer_id) {
        if (!env.STRIPE_SECRET_KEY) return json({ error: "Billing must be safely disconnected before deletion." }, 503);
        try {
          const subs = await stripe(env.STRIPE_SECRET_KEY, "subscriptions?customer=" + encodeURIComponent(user.stripe_customer_id) + "&status=all&limit=100");
          for (const sub of subs.data || []) if (["active","trialing","past_due","unpaid"].includes(sub.status)) await stripe(env.STRIPE_SECRET_KEY, "subscriptions/" + sub.id, "DELETE");
        } catch (error) { console.error("OVERLOAD billing cancellation failed", String(error?.message || error)); return json({ error: "Could not confirm cancellation. Account has not been deleted." }, 502); }
      }
      await env.BILLING_DB.prepare("DELETE FROM accounts WHERE id=?").bind(user.id).run();
      return json({ ok: true, message: "Account deleted." });
    }
    if (url.pathname === "/v1/entitlement" && request.method === "GET") {
      const user = await account(request, env);
      return user ? json({ entitled: isOwner(user, env) || ["premium", "lifetime"].includes(user.plan), cloudServices: isOwner(user, env) || user.plan === "premium", owner: isOwner(user, env), plan: effectivePlan(user, env), accountId: user.id }) : json({ entitled: false, plan: "anonymous" }, 401);
    }
    if (url.pathname === "/v1/billing/checkout" && request.method === "POST") {
      const user = await account(request, env); if (!user) return json({ error: "Sign in required." }, 401);
      return checkout(request, env, user);
    }
    if (url.pathname === "/v1/billing/portal" && request.method === "POST") {
      const user = await account(request, env); if (!user) return json({ error: "Sign in required." }, 401);
      return portal(request, env, user);
    }
    return json({ error: "Not found." }, 404);
  }
};
