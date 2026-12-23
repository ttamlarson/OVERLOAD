/* EXRTN customer account and billing UI. Authentication is handled by Supabase Auth;
   subscription status is read only from the server-side billing API. */
(() => {
  'use strict';
  const config=window.EXRTN_CONFIG||{};
  const api=String(config.billingApi||'').replace(/\/$/,'');
  const key=String(config.supabaseAnonKey||'');
  const base=String(config.supabaseUrl||'').replace(/\/$/,'');
  let session=null,subscription=null,recoveryMode=false;
  const esc=s=>String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const style=document.createElement('style');
  style.textContent='.ex-account-trigger{border:1px solid #454b52;background:#171a1e;color:#fff;border-radius:9px;padding:6px 9px;font-size:10px;line-height:1.1;font-weight:800;letter-spacing:.01em;max-width:150px;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:0 1 auto}.ex-auth-backdrop{position:fixed;inset:0;z-index:1001;background:#000d;display:none;align-items:center;justify-content:center;padding:14px}.ex-auth-backdrop.open{display:flex}.ex-auth-card{width:min(100%,520px);max-height:92dvh;overflow:auto;background:#111417;color:#fff;border:1px solid #343a40;border-radius:18px;padding:19px}.ex-auth-card h2{margin:5px 0}.ex-auth-card label{display:block;font-size:12px;color:#b6bdc5;margin:12px 0 5px}.ex-auth-card input{width:100%;background:#090b0d;border:1px solid #424950;border-radius:9px;padding:11px;color:#fff}.ex-auth-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.ex-auth-actions button{border:1px solid #e87524;background:#e87524;color:#111;border-radius:9px;padding:10px 13px;font-weight:850}.ex-auth-actions .secondary{background:#20252a;color:#fff;border-color:#454b52}.ex-auth-status{font-size:13px;min-height:22px;color:#b9e4c8}.ex-auth-profile{border:1px solid #3b4148;border-radius:12px;padding:12px;margin:10px 0}.ex-auth-plan{border:1px solid #3b4148;border-radius:12px;padding:12px;margin:10px 0;background:#1b2025}.ex-auth-muted{font-size:12px;color:#aab1b9}';
  document.head.appendChild(style);
  const trigger=document.createElement('button');trigger.type='button';trigger.className='ex-account-trigger';trigger.textContent='ACCOUNT';trigger.setAttribute('aria-haspopup','dialog');
  document.querySelector('header')?.appendChild(trigger);
  const overlay=document.createElement('div');overlay.className='ex-auth-backdrop';
  overlay.innerHTML='<section class="ex-auth-card" role="dialog" aria-modal="true" aria-labelledby="exAuthTitle"><div class="between"><span class="eyebrow">EXRTN MEMBER ACCESS</span><button class="iconbtn" type="button" data-close aria-label="Close">✕</button></div><h2 id="exAuthTitle">Your account</h2><p class="ex-auth-muted">Create an account or sign in. Your subscription status is verified by EXRTN servers.</p><div id="exAuthForm"><label for="exAuthName">Your name</label><input id="exAuthName" type="text" autocomplete="name" maxlength="60" placeholder="First name or display name"><label for="exAuthEmail">Email</label><input id="exAuthEmail" type="email" autocomplete="email" maxlength="254" placeholder="you@example.com"><label for="exAuthPassword">Password</label><input id="exAuthPassword" type="password" autocomplete="current-password" minlength="6" maxlength="128" placeholder="At least 6 characters"><div class="ex-auth-actions"><button type="button" data-auth="signup">Create account</button><button type="button" data-auth="login" class="secondary">Sign in</button><button type="button" data-auth="reset" class="secondary">Reset password</button></div><p class="ex-auth-muted">Email confirmation may be required. Use the password reset option from your Supabase-hosted email flow if you lose access.</p></div><div id="exAuthRecovery" hidden><label for="exAuthNewPassword">New password</label><input id="exAuthNewPassword" type="password" autocomplete="new-password" minlength="6" maxlength="128"><div class="ex-auth-actions"><button type="button" data-auth="set-password">Update password</button></div></div><div id="exAuthMember" hidden><div id="exAuthProfile" class="ex-auth-profile" hidden><label for="exAuthDisplayName">Name shown on your account button</label><input id="exAuthDisplayName" type="text" autocomplete="name" maxlength="60" placeholder="Your name"><div class="ex-auth-actions"><button type="button" data-auth="save-name">Save name</button></div></div><div id="exAuthMemberContent"><div class="ex-auth-plan" id="exAuthPlan">Checking membership…</div><div class="ex-auth-actions"><button type="button" data-checkout="monthly">Monthly · A$9.99</button><button type="button" data-checkout="annual">Annual · A$69.99</button><button type="button" data-auth="cancel" class="secondary" hidden>Cancel subscription</button><button type="button" data-auth="portal" class="secondary">Manage billing</button><button type="button" data-auth="refresh" class="secondary">Refresh status</button><button type="button" data-auth="logout" class="secondary">Sign out</button></div></div></div><p class="ex-auth-status" id="exAuthStatus" role="status" aria-live="polite"></p><p class="ex-auth-muted">Core local training remains available without a subscription. Subscription payments are processed by Stripe; EXRTN does not collect card details.</p></section>';
  document.body.appendChild(overlay);
  const $=id=>overlay.querySelector('#'+id),status=$('exAuthStatus');
  const message=s=>{status.textContent=s};
  const saveSession=s=>{session=s;try{if(s){localStorage.setItem('exrtn_auth_session',JSON.stringify(s));sessionStorage.removeItem('exrtn_auth_session')}else{localStorage.removeItem('exrtn_auth_session');sessionStorage.removeItem('exrtn_auth_session')}}catch{}};
  try{const saved=localStorage.getItem('exrtn_auth_session')||sessionStorage.getItem('exrtn_auth_session');session=saved?JSON.parse(saved):null;if(session)localStorage.setItem('exrtn_auth_session',JSON.stringify(session));sessionStorage.removeItem('exrtn_auth_session')}catch{session=null}
  const recoveryParams=new URLSearchParams(location.hash.replace(/^#/,'').replace(/^\?/,''));
  if(recoveryParams.get('type')==='recovery'&&recoveryParams.get('access_token')){session={access_token:recoveryParams.get('access_token'),refresh_token:recoveryParams.get('refresh_token')||'',expires_at:Math.floor(Date.now()/1000)+3600};recoveryMode=true;saveSession(session);history.replaceState(null,'',location.pathname+location.search);}
  const configured=()=>Boolean(base.startsWith('https://')&&key&&api.startsWith('https://'));
  async function auth(path,body){
    if(!configured())throw new Error('Account service is not configured yet. EXRTN setup is still in progress.');
    const response=await fetch(base+'/auth/v1/'+path,{method:'POST',headers:{'content-type':'application/json','apikey':key},body:JSON.stringify(body)});
    const data=await response.json().catch(()=>({}));
    if(!response.ok)throw new Error(data.msg||data.message||data.error_description||'Account request failed.');
    return data;
  }
  async function apiCall(path,body){
    if(!session?.access_token)throw new Error('Please sign in first.');
    const response=await fetch(api+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+session.access_token,'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
    const data=await response.json().catch(()=>({}));
    if(!response.ok){const detail=data.stage?' ['+String(data.stage).replace(/[^a-z0-9_ -]/gi,'').slice(0,48)+']':'';const received=typeof data.receivedPlan==='string'?' received plan: '+data.receivedPlan:' received plan: <missing>';const stripe=data.stripeCode?' Stripe code: '+String(data.stripeCode).slice(0,60):'';const param=data.stripeParam?' field: '+String(data.stripeParam).slice(0,60):'';const status=data.stripeStatus?' HTTP '+String(data.stripeStatus):'';const message=data.stripeMessage?' Details: '+String(data.stripeMessage).slice(0,220):'';throw new Error((data.error||'Account service unavailable.')+detail+(data.stage==='plan_validation'?received:stripe+param+status+message));}
    return data;
  }
  function render(){
    const signed=Boolean(session?.access_token);
    const displayName=String(session?.user?.user_metadata?.full_name||session?.user?.user_metadata?.name||'').trim();const firstName=displayName.split(' ')[0];trigger.textContent=signed&&firstName?'Hi '+firstName.toUpperCase():'ACCOUNT';trigger.title=signed&&displayName?'Signed in as '+displayName:'Open your EXRTN account';
    $('exAuthForm').hidden=signed||recoveryMode;$('exAuthRecovery').hidden=!recoveryMode;$('exAuthMember').hidden=!signed||recoveryMode;
    if(recoveryMode){$('exAuthTitle').textContent='Choose a new password';trigger.textContent='PASSWORD RESET';return;}
    if(signed){$('exAuthTitle').textContent='Member account';const hasName=Boolean(displayName);$('exAuthProfile').hidden=hasName;$('exAuthMemberContent').hidden=!hasName;$('exAuthDisplayName').value=displayName;$('exAuthPlan').textContent='Signed in as '+(session.user?.email||'member')+'. Subscription status is being checked.';if(hasName)refresh();else message('Add your name to finish setting up your account.');}
    else{$('exAuthTitle').textContent='Your account';subscription=null;}
  }
  async function refresh(){
    try{
      if(session?.refresh_token){const refreshed=await auth('token?grant_type=refresh_token',{refresh_token:session.refresh_token});saveSession(refreshed);}
      const data=await apiCall('/v1/billing/status');
      subscription=data.subscription;
      const owner=data.isOwner===true||data.plan==='owner';
      if(owner)subscription={isOwner:true};
      $('exAuthPlan').textContent=owner
        ?'OWNER ACCESS · Lifetime premium access. No subscription or payment required.'
        :data.plan==='subscription'
          ?'Subscription active · '+(data.subscription.status||'active')+(data.subscription.current_period_end?' · renews/ends '+new Date(data.subscription.current_period_end*1000).toLocaleDateString():'')
          :'Free plan · Core local training is available. Choose a plan to unlock subscription services.';
      overlay.querySelectorAll('[data-checkout],[data-auth="portal"]').forEach(button=>button.hidden=owner);
      const cancelButton=overlay.querySelector('[data-auth="cancel"]');
      cancelButton.hidden=owner||data.plan!=='subscription'||!data.subscription;
      cancelButton.disabled=Boolean(data.subscription?.cancel_at_period_end);
      cancelButton.textContent=data.subscription?.cancel_at_period_end?'Cancellation scheduled':'Cancel subscription';
      message('');
    }catch(e){$('exAuthPlan').textContent='Could not verify subscription status.';message(e.message);}
  }
  trigger.addEventListener('click',()=>{overlay.classList.add('open');render();});
  overlay.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>overlay.classList.remove('open')));
  overlay.addEventListener('click',e=>{if(e.target===overlay)overlay.classList.remove('open')});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')overlay.classList.remove('open')});
  overlay.querySelectorAll('[data-auth]').forEach(button=>button.addEventListener('click',async()=>{
    const action=button.dataset.auth;button.disabled=true;message('Please wait…');
    try{
      if(action==='save-name'){const name=$('exAuthDisplayName').value.trim();if(!name)throw new Error('Enter your name.');const response=await fetch(base+'/auth/v1/user',{method:'PUT',headers:{apikey:key,authorization:'Bearer '+session.access_token,'content-type':'application/json'},body:JSON.stringify({data:{...(session.user?.user_metadata||{}),full_name:name}})});const updated=await response.json().catch(()=>({}));if(!response.ok)throw new Error(updated.msg||'Name could not be saved.');session={...session,user:updated};saveSession(session);message('Name saved.');render();return;}
      if(action==='set-password'){const password=$('exAuthNewPassword').value;if(password.length<6)throw new Error('Use a password with at least 6 characters.');const response=await fetch(base+'/auth/v1/user',{method:'PUT',headers:{apikey:key,authorization:'Bearer '+session.access_token,'content-type':'application/json'},body:JSON.stringify({password})});if(!response.ok)throw new Error('Password could not be updated. Request a new reset email and try again.');saveSession(null);recoveryMode=false;message('Password updated. Sign in with your new password.');render();return;}
      if(action==='reset'){const email=$('exAuthEmail').value.trim();if(!email)throw new Error('Enter your account email first.');const response=await fetch(base+'/auth/v1/recover?redirect_to='+encodeURIComponent(location.origin+location.pathname),{method:'POST',headers:{'content-type':'application/json','apikey':key},body:JSON.stringify({email})});if(!response.ok)throw new Error('Password reset could not be requested.');message('If the account exists, a password reset email has been sent.');return;}
      if(action==='cancel'){if(!window.confirm('Open Stripe billing to cancel your EXRTN subscription? You can review the cancellation date before confirming.'))return;const result=await apiCall('/v1/billing/portal',{});if(!result.url||!result.url.startsWith('https://billing.stripe.com/'))throw new Error('Billing management link could not be verified.');location.assign(result.url);return;}
      if(action==='portal'){const result=await apiCall('/v1/billing/portal',{});if(!result.url||!result.url.startsWith('https://billing.stripe.com/'))throw new Error('Billing portal link could not be verified.');location.assign(result.url);return;}
      if(action==='signup'||action==='login'){
        const email=$('exAuthEmail').value.trim(),password=$('exAuthPassword').value,name=$('exAuthName').value.trim();
        if(!email||!password)throw new Error('Enter your email and password.');if(action==='signup'&&!name)throw new Error('Enter your name to create your account.');
        if(action==='signup'&&password.length<6)throw new Error('Use a password with at least 6 characters.');
        const data=await auth(action==='signup'?'signup':'token?grant_type=password',{email,password,...(action==='signup'?{options:{emailRedirectTo:location.origin+location.pathname,data:{full_name:name}}}:{})});
        if(!data.access_token){message('Check your email to confirm the account, then sign in.');return;}
        saveSession(data);message(action==='signup'?'Account created.':'Signed in.');render();
      }else if(action==='logout'){if(session?.access_token){fetch(base+'/auth/v1/logout',{method:'POST',headers:{apikey:key,authorization:'Bearer '+session.access_token}}).catch(()=>{});}saveSession(null);subscription=null;render();message('Signed out.');}
      else await refresh();
    }catch(e){message(e.message)}
    finally{button.disabled=false}
  }));
  overlay.querySelectorAll('[data-checkout]').forEach(button=>button.addEventListener('click',async()=>{
    button.disabled=true;message('Opening secure Stripe checkout…');
    try{const selectedPlan=String(button.getAttribute('data-checkout')||'').trim().toLowerCase();if(!['monthly','annual'].includes(selectedPlan))throw new Error('The selected plan could not be identified. Please refresh and try again.');const result=await apiCall('/v1/billing/checkout',{plan:selectedPlan});if(!result.url||!result.url.startsWith('https://checkout.stripe.com/'))throw new Error('Checkout link could not be verified.');location.assign(result.url);}
    catch(e){message(e.message);button.disabled=false}
  }));
  let accessRefreshPromise=null;
  async function getValidAccessToken(){
    if(!session?.access_token)return null;
    const tokenExpiry=()=>{
      const explicit=Number(session?.expires_at||0);
      if(explicit>0)return explicit;
      try{const part=String(session.access_token).split('.')[1];if(!part)return 0;const claims=JSON.parse(atob(part.replace(/-/g,'+').replace(/_/g,'/')));return Number(claims.exp)||0;}catch{return 0;}
    };
    if(tokenExpiry()>Math.floor(Date.now()/1000)+60)return session.access_token;
    if(!session.refresh_token)return null;
    if(!accessRefreshPromise){
      accessRefreshPromise=(async()=>{
        const refreshed=await auth('token?grant_type=refresh_token',{refresh_token:session.refresh_token});
        if(!refreshed?.access_token)throw new Error('Your EXRTN session has expired. Please sign in again.');
        saveSession({...session,...refreshed});
        return session.access_token;
      })().finally(()=>{accessRefreshPromise=null;});
    }
    try{return await accessRefreshPromise;}catch(error){throw new Error('Your EXRTN sign-in needs refreshing. Please sign out and sign in again.');}
  }
  window.EXRTN_ACCOUNT=Object.freeze({
    getAccessToken:()=>session?.access_token||null,
    getValidAccessToken,

    getSubscription:()=>subscription,
    refreshSubscription:refresh,
    isPaid:()=>Boolean(subscription?.isOwner===true||subscription&&['active','trialing'].includes(subscription.status))
  });
  render();
})();
