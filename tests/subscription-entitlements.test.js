'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const E = require('../www/overload-entitlements.js');
const now = 1800000000000;
const active = (overrides={}) => ({ entitlementId:E.ENTITLEMENT_ID,isActive:true,source:'server_verified',productId:E.PRODUCT_IDS.annual,expiresAt:now+60000,lastVerifiedAt:now,willRenew:true,...overrides });
test('unverified client claims never grant Pro',()=>{for(const x of [null,{}, {tier:'pro',isActive:true},{isActive:true,source:'client'}])assert.equal(E.normalize(x,now).tier,'free')});
test('verified active entitlement grants Pro features',()=>{const x=E.normalize(active(),now);assert.equal(x.tier,'pro');assert.equal(E.can('advanced_analytics',x),true)});
test('expiry, revocation and wrong entitlement remove Pro access',()=>{assert.equal(E.normalize(active({expiresAt:now-1}),now).tier,'free');assert.equal(E.normalize(active({isActive:false}),now).tier,'free');assert.equal(E.normalize(active({entitlementId:'other'}),now).tier,'free')});
test('verified offline cache expires after 24 hours',()=>{const x=active({source:'verified_cache',lastVerifiedAt:now-1000});assert.equal(E.normalize(x,now).tier,'pro');assert.equal(E.normalize({...x,lastVerifiedAt:now-E.OFFLINE_GRACE_MS-1},now).tier,'free')});
test('core logging and data export stay available to Free users',()=>{const x=E.freeState();assert.equal(E.can('workout_logging',x),true);assert.equal(E.can('data_export',x),true);assert.equal(E.can('advanced_analytics',x),false)});

test('PWA subscription preview uses approved test prices and does not enable checkout prematurely',()=>{
 const html=require('node:fs').readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
 assert.match(html,/A\$9\.99/);
 assert.match(html,/A\$69\.99/);
 assert.match(html,/Subscriptions not yet available/);
 assert.match(html,/data-tab="subscription"/);
});
