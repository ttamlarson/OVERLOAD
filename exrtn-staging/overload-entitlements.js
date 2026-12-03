/* OVERLOAD subscription entitlement contract.
 * Client-side state is advisory only. Paid access requires a verified store/server
 * entitlement; localStorage flags and unverified purchase callbacks are never trusted.
 */
(function (root) {
  'use strict';
  const PRODUCT_IDS = Object.freeze({ monthly: 'overload_pro_monthly', annual: 'overload_pro_annual' });
  const ENTITLEMENT_ID = 'overload_pro';
  const OFFLINE_GRACE_MS = 24 * 60 * 60 * 1000;
  const PRO_FEATURES = Object.freeze(['advanced_analytics','advanced_coaching','nutrition_insights','cloud_sync','wearable_insights','premium_programmes']);
  function freeState() {
    return Object.freeze({ tier:'free', isActive:false, productId:null, expiresAt:null, willRenew:null, source:'unverified', lastVerifiedAt:null });
  }
  function normalize(value, now = Date.now()) {
    if (!value || typeof value !== 'object') return freeState();
    const source = String(value.source || '');
    const verifiedSource = source === 'server_verified' || source === 'store_verified';
    const cachedSource = source === 'verified_cache';
    const verifiedAt = Number(value.lastVerifiedAt);
    const expiresAt = value.expiresAt == null ? null : Number(value.expiresAt);
    const cacheFresh = cachedSource && Number.isFinite(verifiedAt) && now >= verifiedAt && now - verifiedAt <= OFFLINE_GRACE_MS;
    const verified = verifiedSource || cacheFresh;
    const active = verified && value.entitlementId === ENTITLEMENT_ID && value.isActive === true &&
      (expiresAt === null || (Number.isFinite(expiresAt) && expiresAt > now));
    return Object.freeze({
      tier: active ? 'pro' : 'free', isActive:active,
      productId:active && typeof value.productId === 'string' ? value.productId : null,
      expiresAt:active ? expiresAt : null,
      willRenew:active && typeof value.willRenew === 'boolean' ? value.willRenew : null,
      source:verified ? source : 'unverified', lastVerifiedAt:verified ? verifiedAt : null
    });
  }
  function can(feature, entitlement) {
    if (!PRO_FEATURES.includes(feature)) return true;
    return normalize(entitlement).isActive;
  }
  const api = Object.freeze({ ENTITLEMENT_ID, PRODUCT_IDS, PRO_FEATURES, OFFLINE_GRACE_MS, normalize, freeState, can });
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OverloadEntitlements = api;
})(typeof window !== 'undefined' ? window : globalThis);
