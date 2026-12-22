/**
 * EXRTN billing API.
 * Authentication: Supabase-issued asymmetric JWT (ES256/RS256).
 * Billing: Stripe Checkout + signed, idempotent webhooks.
 * Never accepts client-supplied entitlement state or stores card data.
 */
const json=(body,status=200,headers={})=>new Response(JSON.stringify(body),{status,headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const enc=new TextEncoder();
let jwksCache=null,jwksExpiry=0;
const b64url=value=>Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/").padEnd(Math.ceil(value.length/4)*4,"=")),c=>c.charCodeAt(0));
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,"0")).join("");
const safeEqual=(a,b)=>{if(typeof a!=="string"||typeof b!=="string"||a.length!==b.length)return false;let x=0;for(let i=0;i<a.length;i++)x|=a.charCodeAt(i)^b.charCodeAt(i);return x===0};
async function getJwks(env){
  if(jwksCache&&Date.now()<jwksExpiry)return jwksCache;
  const base=String(env.SUPABASE_URL||"").replace(/\/$/,"");
  if(!/^https:\/\//.test(base))throw new Error("Supabase auth is not configured");
  const response=await fetch(base+"/auth/v1/.well-known/jwks.json",{headers:{accept:"application/json"}});
  if(!response.ok)throw new Error("Could not load auth signing keys");
  jwksCache=await response.json();jwksExpiry=Date.now()+300000;return jwksCache;
}
export async function verifyUserToken(token,env){
  try{
    const parts=String(token||"").split(".");if(parts.length!==3)return null;
    const decode=s=>JSON.parse(new TextDecoder().decode(b64url(s)));
    const header=decode(parts[0]),claims=decode(parts[1]);
    if(!["ES256","RS256"].includes(header.alg)||!header.kid)return null;
    const base=String(env.SUPABASE_URL||"").replace(/\/$/,"");
    if(claims.iss!==base+"/auth/v1"||claims.aud!=="authenticated"||typeof claims.sub!=="string"||!claims.sub||!Number.isFinite(claims.exp)||claims.exp<=Date.now()/1000)return null;
    const jwks=await getJwks(env),jwk=(jwks.keys||[]).find(k=>k.kid===header.kid&&k.use!=="enc");
    if(!jwk)return null;
    const algorithm=header.alg==="ES256"?{name:"ECDSA",namedCurve:"P-256"}:{name:"RSASSA-PKCS1-v1_5",hash:"SHA-256"};
    const verifyAlgorithm=header.alg==="ES256"?{name:"ECDSA",hash:"SHA-256"}:{name:"RSASSA-PKCS1-v1_5"};
    const key=await crypto.subtle.importKey("jwk",jwk,algorithm,false,["verify"]);
    const ok=await crypto.subtle.verify(verifyAlgorithm,key,b64url(parts[2]),enc.encode(parts[0]+"."+parts[1]));
    const app=claims.app_metadata&&typeof claims.app_metadata==="object"?claims.app_metadata:{};
    const isOwner=app.exrtn_owner===true||app.exrtn_entitlement==="lifetime";
    return ok?{id:claims.sub,email:typeof claims.email==="string"?claims.email:null,isOwner}:null;
  }catch{return null}
}
async function requireUser(request,env){
  const auth=request.headers.get("authorization")||"";
  if(!auth.startsWith("Bearer "))return null;
  return verifyUserToken(auth.slice(7).trim(),env);
}
function originHeaders(request,env){
  const origin=request.headers.get("Origin")||"";
  let allowed=false;
  try{
    const parsed=new URL(origin);
    const host=parsed.hostname.toLowerCase();
    const configured=String(env.EXRTN_ALLOWED_ORIGIN||"");
    const configuredHost=configured?new URL(configured).hostname.toLowerCase():"";
    const productionHosts=new Set(["exrtn.com","www.exrtn.com"]);
    const previewHost=host==="exrtn-preview.pages.dev"||host.endsWith(".exrtn-preview.pages.dev");
    allowed=parsed.protocol==="https:"&&(productionHosts.has(host)||previewHost||origin===configured||host===configuredHost);
  }catch{}
  if(!allowed)return null;
  return {"access-control-allow-origin":origin,"vary":"Origin","access-control-allow-headers":"authorization,content-type,stripe-signature","access-control-allow-methods":"GET,POST,OPTIONS"};
}
async function stripeRequest(env,path,params){
  if(!env.STRIPE_SECRET_KEY)throw new Error("Stripe is not configured");
  const response=await fetch("https://api.stripe.com/v1/"+path,{method:"POST",headers:{authorization:"Bearer "+env.STRIPE_SECRET_KEY,"content-type":"application/x-www-form-urlencoded"},body:new URLSearchParams(params)});
  const data=await response.json();if(!response.ok){const err=new Error(data.error?.message||"Stripe request failed");err.status=response.status;err.type=data.error?.type||"";err.code=data.error?.code||"";err.param=data.error?.param||"";throw err;}return data;
}
async function signatureValid(raw,header,secret){
  const parts=String(header||"").split(",").map(x=>x.split("="));
  const timestamp=parts.find(x=>x[0]==="t")?.[1],signatures=parts.filter(x=>x[0]==="v1").map(x=>x[1]);
  if(!timestamp||!/^\d+$/.test(timestamp)||Math.abs(Date.now()/1000-Number(timestamp))>300||!secret)return false;
  const key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  const digest=hex(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(timestamp+"."+raw))));
  return signatures.some(sig=>safeEqual(sig,digest));
}
async function upsertSubscription(db,sub,userId){
  const customer=typeof sub.customer==="string"?sub.customer:sub.customer?.id;
  if(!customer||!sub.id||!userId)return;
  const now=new Date().toISOString();
  await db.prepare("INSERT INTO exrtn_subscriptions (stripe_subscription_id,user_id,stripe_customer_id,status,price_id,current_period_end,cancel_at_period_end,updated_at) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(stripe_subscription_id) DO UPDATE SET status=excluded.status,price_id=excluded.price_id,current_period_end=excluded.current_period_end,cancel_at_period_end=excluded.cancel_at_period_end,updated_at=excluded.updated_at")
    .bind(sub.id,userId,customer,String(sub.status||"unknown"),sub.items?.data?.[0]?.price?.id||"",sub.current_period_end||null,sub.cancel_at_period_end?1:0,now).run();
}
export async function handleBillingRequest(request,env){
  const url=new URL(request.url),path=url.pathname;
  // Stripe server-to-server webhooks do not send browser Origin headers.
  if(path==="/v1/billing/webhook"){
    if(request.method!=="POST")return json({error:"Method not allowed"},405);
    const raw=await request.text();
    if(raw.length>1024*1024)return json({error:"Payload too large"},413);
    if(!await signatureValid(raw,request.headers.get("stripe-signature"),env.STRIPE_WEBHOOK_SECRET))return json({error:"Invalid webhook signature"},400);
    if(!env.SYNC_DB)return json({error:"Billing storage unavailable"},503);
    let event;try{event=JSON.parse(raw)}catch{return json({error:"Invalid event"},400)}
    const already=await env.SYNC_DB.prepare("SELECT stripe_event_id FROM exrtn_billing_events WHERE stripe_event_id=?").bind(event.id).first();
    if(already)return json({received:true,duplicate:true});
    const obj=event.data?.object;
    try{
      if(event.type==="checkout.session.completed"&&obj?.mode==="subscription"&&obj.subscription&&obj.client_reference_id){
        if(!env.STRIPE_SECRET_KEY)return json({error:"Stripe API credentials unavailable"},503);
        const customerId=typeof obj.customer==="string"?obj.customer:obj.customer?.id;
        if(!customerId)return json({error:"Checkout event has no customer"},400);
        await env.SYNC_DB.prepare("INSERT INTO exrtn_billing_customers(user_id,stripe_customer_id,created_at,updated_at) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET stripe_customer_id=excluded.stripe_customer_id,updated_at=excluded.updated_at")
          .bind(obj.client_reference_id,customerId,new Date().toISOString(),new Date().toISOString()).run();
        const sub=await fetch("https://api.stripe.com/v1/subscriptions/"+encodeURIComponent(obj.subscription),{headers:{authorization:"Bearer "+env.STRIPE_SECRET_KEY}});
        if(!sub.ok)throw new Error("Could not retrieve checkout subscription");
        await upsertSubscription(env.SYNC_DB,await sub.json(),obj.client_reference_id);
      }else if(event.type==="customer.subscription.created"||event.type==="customer.subscription.updated"||event.type==="customer.subscription.deleted"){
        const customerId=typeof obj?.customer==="string"?obj.customer:obj?.customer?.id;
        const row=await env.SYNC_DB.prepare("SELECT user_id FROM exrtn_billing_customers WHERE stripe_customer_id=?").bind(customerId).first();
        if(row)await upsertSubscription(env.SYNC_DB,obj,row.user_id);
      }
      await env.SYNC_DB.prepare("INSERT INTO exrtn_billing_events(stripe_event_id,event_type,processed_at) VALUES(?,?,?)").bind(event.id,event.type,new Date().toISOString()).run();
      return json({received:true});
    }catch{return json({error:"Webhook processing failed; Stripe will retry"},500)}
  }
  const cors=originHeaders(request,env);if(!cors)return json({error:"Origin not allowed"},403);
  if(request.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
  const user=await requireUser(request,env);if(!user)return json({error:"Sign in required"},401,cors);
  if(user.isOwner){
    if(path==="/v1/billing/status"&&request.method==="GET")return json({plan:"owner",isOwner:true,entitlement:"lifetime",subscription:null},200,cors);
    if((path==="/v1/billing/checkout"||path==="/v1/billing/portal")&&request.method==="POST")return json({error:"Lifetime owner access is already active."},409,cors);
  }
  if(!env.SYNC_DB)return json({error:"Billing storage unavailable"},503,cors);
  if(path==="/v1/billing/status"&&request.method==="GET"){
    // Reconcile against Stripe on every manual status refresh. Webhooks remain
    // the primary update path, but this repairs missed/delayed webhook delivery.
    try{
      const customer=await env.SYNC_DB.prepare("SELECT stripe_customer_id FROM exrtn_billing_customers WHERE user_id=?").bind(user.id).first();
      if(customer?.stripe_customer_id&&env.STRIPE_SECRET_KEY){
        const stripeResponse=await fetch("https://api.stripe.com/v1/subscriptions?customer="+encodeURIComponent(customer.stripe_customer_id)+"&status=all&limit=10",{headers:{authorization:"Bearer "+env.STRIPE_SECRET_KEY,accept:"application/json"}});
        if(stripeResponse.ok){
          const stripeData=await stripeResponse.json();
          for(const sub of stripeData.data||[])await upsertSubscription(env.SYNC_DB,sub,user.id);
        }
      }
    }catch(error){console.error("[EXRTN_BILLING_RECONCILE_FAILED]",String(error?.message||error).slice(0,180));}
    const rows=await env.SYNC_DB.prepare("SELECT status,price_id,current_period_end,cancel_at_period_end FROM exrtn_subscriptions WHERE user_id=? ORDER BY updated_at DESC").bind(user.id).all();
    const active=(rows.results||[]).find(x=>["active","trialing"].includes(x.status));
    return json({plan:active?"subscription":"free",subscription:active||null},200,cors);
  }
  if(path==="/v1/billing/cancel"&&request.method==="POST"){
    const customer=await env.SYNC_DB.prepare("SELECT stripe_customer_id FROM exrtn_billing_customers WHERE user_id=?").bind(user.id).first();
    if(!customer?.stripe_customer_id)return json({error:"No billing customer is linked to this account"},404,cors);
    if(!env.STRIPE_SECRET_KEY)return json({error:"Payments are not configured yet"},503,cors);
    try{
      const listed=await fetch("https://api.stripe.com/v1/subscriptions?customer="+encodeURIComponent(customer.stripe_customer_id)+"&status=all&limit=100",{headers:{authorization:"Bearer "+env.STRIPE_SECRET_KEY,accept:"application/json"}});
      if(!listed.ok)throw new Error("Could not retrieve subscriptions");
      const data=await listed.json();
      const cancellable=(data.data||[]).filter(sub=>["active","trialing"].includes(sub.status)&&!sub.cancel_at_period_end);
      for(const sub of cancellable){
        const updated=await stripeRequest(env,"subscriptions/"+encodeURIComponent(sub.id),{cancel_at_period_end:"true"});
        await upsertSubscription(env.SYNC_DB,updated,user.id);
      }
      return json({cancelled:cancellable.length>0,cancelledCount:cancellable.length,alreadyScheduled:cancellable.length===0},200,cors);
    }catch(error){
      console.error("[EXRTN_BILLING_CANCEL_FAILED]",String(error?.message||error).slice(0,180));
      return json({error:"Could not schedule subscription cancellation. Please use Manage billing or try again."},502,cors);
    }
  }
  if(path==="/v1/billing/portal"&&request.method==="POST"){
    const customer=await env.SYNC_DB.prepare("SELECT stripe_customer_id FROM exrtn_billing_customers WHERE user_id=?").bind(user.id).first();
    if(!customer?.stripe_customer_id)return json({error:"No billing customer is linked to this account"},404,cors);
    try{
      const portal=await stripeRequest(env,"billing_portal/sessions",{customer:customer.stripe_customer_id,return_url:env.EXRTN_SUCCESS_URL});
      return json({url:portal.url},200,cors);
    }catch{return json({error:"Could not open billing management"},502,cors)}
  }
  if(path==="/v1/billing/checkout"&&request.method==="POST"){
    let body;try{body=await request.json()}catch{return json({error:"Invalid request"},400,cors)}
    const selectedPlan=typeof body?.plan==="string"?body.plan.trim().toLowerCase():"";
    const priceId=selectedPlan==="monthly"?env.STRIPE_PRICE_MONTHLY:selectedPlan==="annual"?env.STRIPE_PRICE_ANNUAL:null;
    if(!priceId)return json({error:"Choose a valid subscription plan",stage:"plan_validation",receivedPlan:selectedPlan||null},400,cors);
    if(!env.STRIPE_SECRET_KEY)return json({error:"Payments are not configured yet"},503,cors);
    const active=await env.SYNC_DB.prepare("SELECT stripe_subscription_id FROM exrtn_subscriptions WHERE user_id=? AND status IN ('active','trialing') LIMIT 1").bind(user.id).first();
    if(active)return json({error:"An active subscription already exists. Use Manage billing to change or cancel it."},409,cors);
    let checkoutStage="customer_lookup";
    try{
      let customer=await env.SYNC_DB.prepare("SELECT stripe_customer_id FROM exrtn_billing_customers WHERE user_id=?").bind(user.id).first();
      let customerId=customer?.stripe_customer_id;
      if(!customerId){
        checkoutStage="stripe_customer_create";
        const created=await stripeRequest(env,"customers",{...(user.email?{email:user.email}:{}),"metadata[user_id]":user.id});
        customerId=created.id;
        if(!customerId)throw new Error("Stripe customer response did not include an ID");
        checkoutStage="customer_save";
        await env.SYNC_DB.prepare("INSERT INTO exrtn_billing_customers(user_id,stripe_customer_id,created_at,updated_at) VALUES(?,?,?,?)").bind(user.id,customerId,new Date().toISOString(),new Date().toISOString()).run();
      }
      checkoutStage="stripe_checkout_create";
      const returnOrigin=request.headers.get("Origin");
      const returnUrl=new URL(returnOrigin);
      const successUrl=returnUrl.origin+returnUrl.pathname+"?checkout=success&session_id={CHECKOUT_SESSION_ID}";
      const cancelUrl=returnUrl.origin+returnUrl.pathname+"?checkout=cancelled";
      const session=await stripeRequest(env,"checkout/sessions",{mode:"subscription",customer:customerId,"line_items[0][price]":priceId,"line_items[0][quantity]":"1",success_url:successUrl,cancel_url:cancelUrl,"client_reference_id":user.id,"metadata[user_id]":user.id,"subscription_data[metadata][user_id]":user.id});
      if(!session.url)throw new Error("Stripe Checkout response did not include a URL");
      return json({url:session.url},200,cors);
    }catch(error){
      const diagnostic={stage:checkoutStage,name:String(error?.name||"Error").slice(0,40),status:Number.isFinite(Number(error?.status))?Number(error.status):null,type:String(error?.type||"").slice(0,60),code:String(error?.code||"").slice(0,60),param:String(error?.param||"").slice(0,60),message:String(error?.message||"").replace(/[\\r\\n]+/g," ").slice(0,220)};
      console.error("[EXRTN_CHECKOUT_FAILURE]",JSON.stringify(diagnostic));
      return json({error:"Could not start checkout",code:"EXRTN_CHECKOUT_FAILED",stage:checkoutStage,stripeCode:diagnostic.code||null,stripeParam:diagnostic.param||null,stripeStatus:diagnostic.status||null,stripeMessage:diagnostic.message||null},502,cors);
    }
  }
  return json({error:"Not found"},404,cors);
}
