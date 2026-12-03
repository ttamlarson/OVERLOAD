/* EXRTN commercial preview — local-only demonstration.
 * No password collection, real authentication, payment processing or paid entitlement.
 * Replace this adapter with server-issued sessions and verified billing webhooks before launch.
 */
(() => {
  'use strict';
  const KEY = 'exrtnCommercialDemo_v1';
  const read = () => {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; }
    catch { return {}; }
  };
  const write = value => localStorage.setItem(KEY, JSON.stringify(value));
  const escapeHtml = value => String(value || '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const state = read();
  const style = document.createElement('style');
  style.textContent = `
    .ex-account-trigger{border:1px solid #454b52;background:#171a1e;color:#f5f6f7;border-radius:10px;padding:9px 12px;font-weight:800;font-size:12px;letter-spacing:.04em}
    .ex-account-trigger:focus-visible,.ex-modal button:focus-visible,.ex-modal input:focus-visible{outline:2px solid #e87524;outline-offset:3px}
    .ex-modal-backdrop{position:fixed;inset:0;z-index:1000;background:#000c;display:none;align-items:center;justify-content:center;padding:14px}
    .ex-modal-backdrop.open{display:flex}
    .ex-modal{width:min(100%,620px);max-height:92dvh;overflow:auto;background:#111417;color:#f5f6f7;border:1px solid #343a40;border-radius:20px;padding:20px;box-shadow:0 25px 90px #000a}
    .ex-modal h2{font-size:25px;margin:0 0 5px}.ex-modal p{color:#aab1b9}
    .ex-demo-tag{display:inline-block;border:1px solid #87501f;color:#ffb36c;border-radius:99px;padding:4px 9px;font-size:10px;font-weight:900;letter-spacing:.12em}
    .ex-plan-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin:16px 0}
    .ex-plan{border:1px solid #343a40;background:#191d21;border-radius:14px;padding:14px;min-width:0}
    .ex-plan h3{margin:0 0 5px;font-size:15px}.ex-price{font-size:25px;font-weight:900;letter-spacing:-.04em}.ex-plan small{color:#aab1b9}
    .ex-modal label{display:block;font-size:12px;color:#b6bdc5;margin:12px 0 5px}
    .ex-modal input{width:100%;background:#090b0d;border:1px solid #424950;border-radius:9px;padding:11px;color:white}
    .ex-modal-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:14px}
    .ex-modal-actions button{border:1px solid #e87524;background:#e87524;color:#111;border-radius:9px;padding:10px 13px;font-weight:900}
    .ex-modal-actions button.secondary{background:#20252a;border-color:#454b52;color:#f5f6f7}
    .ex-demo-note{font-size:12px;line-height:1.5;background:#20252a;border-radius:10px;padding:11px;margin:12px 0}
    .ex-demo-status{font-size:13px;color:#b9e4c8;min-height:20px}
    @media(max-width:460px){.ex-plan-grid{grid-template-columns:1fr}.ex-modal{padding:16px}}
  `;
  document.head.appendChild(style);

  const trigger = document.createElement('button');
  trigger.className = 'ex-account-trigger';
  trigger.type = 'button';
  trigger.textContent = 'ACCOUNT / PLANS';
  trigger.setAttribute('aria-haspopup','dialog');
  const header = document.querySelector('header');
  if (header) header.appendChild(trigger);

  const backdrop = document.createElement('div');
  backdrop.className = 'ex-modal-backdrop';
  backdrop.innerHTML = `
    <section class="ex-modal" role="dialog" aria-modal="true" aria-labelledby="exAccountTitle">
      <div class="between"><span class="ex-demo-tag">PRE-LAUNCH DEMO</span><button type="button" class="iconbtn" data-close aria-label="Close">✕</button></div>
      <h2 id="exAccountTitle">Your EXRTN account</h2>
      <p>Preview account and plan selection before secure accounts and real billing are connected.</p>
      <div class="ex-demo-note"><strong>Demo only:</strong> this saves a local preview profile on this device. It is not a secure account, subscription or purchase. Do not enter a password or payment details.</div>
      <label for="exDemoEmail">Email for preview profile</label>
      <input id="exDemoEmail" type="email" autocomplete="email" placeholder="you@example.com" maxlength="160">
      <div class="ex-plan-grid">
        <article class="ex-plan"><h3>Monthly</h3><div class="ex-price">A$9.99</div><small>per month · proposed</small></article>
        <article class="ex-plan"><h3>Annual</h3><div class="ex-price">A$69.99</div><small>per year · proposed</small></article>
        <article class="ex-plan"><h3>One-time</h3><div class="ex-price">Coming soon</div><small>Limited offline feature set · price to confirm</small></article>
        <article class="ex-plan"><h3>Free</h3><div class="ex-price">A$0</div><small>Core local training features</small></article>
      </div>
      <div class="ex-demo-note" id="exDemoCurrent">Current preview access: Free</div>
      <div class="ex-modal-actions">
        <button type="button" data-demo-plan="monthly">Preview monthly access</button>
        <button type="button" data-demo-plan="annual">Preview annual access</button>
        <button type="button" class="secondary" data-demo-plan="free">Reset to free</button>
        <button type="button" class="secondary" data-close>Close</button>
      </div>
      <p class="ex-demo-status" role="status" aria-live="polite" id="exDemoStatus"></p>
    </section>`;
  document.body.appendChild(backdrop);

  const email = backdrop.querySelector('#exDemoEmail');
  const current = backdrop.querySelector('#exDemoCurrent');
  const status = backdrop.querySelector('#exDemoStatus');
  const render = () => {
    email.value = state.email || '';
    const label = state.plan === 'monthly' ? 'Monthly preview (not paid)' : state.plan === 'annual' ? 'Annual preview (not paid)' : 'Free';
    current.textContent = 'Current preview access: ' + label;
  };
  const open = () => { render(); backdrop.classList.add('open'); email.focus(); };
  const close = () => backdrop.classList.remove('open');
  trigger.addEventListener('click', open);
  backdrop.querySelectorAll('[data-close]').forEach(button => button.addEventListener('click', close));
  backdrop.addEventListener('click', event => { if (event.target === backdrop) close(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && backdrop.classList.contains('open')) close(); });
  backdrop.querySelectorAll('[data-demo-plan]').forEach(button => button.addEventListener('click', () => {
    const address = email.value.trim();
    if (address && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) {
      status.textContent = 'Enter a valid email address or leave it blank for an anonymous preview.';
      return;
    }
    state.email = address;
    state.plan = button.dataset.demoPlan;
    state.updatedAt = new Date().toISOString();
    try {
      write(state);
      render();
      status.textContent = state.plan === 'free'
        ? 'Preview reset to free. No billing action was taken.'
        : 'Preview access switched on locally. No checkout, charge or real subscription was created.';
    } catch {
      status.textContent = 'This browser could not save the preview setting.';
    }
  }));
  if (state.plan && !['free','monthly','annual'].includes(state.plan)) {
    state.plan = 'free';
    try { write(state); } catch {}
  }
})();
