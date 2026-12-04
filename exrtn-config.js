/* Public client configuration only. The Supabase anon key is designed for browser use;
   never place service-role or Stripe secret keys in this file. */
window.EXRTN_CONFIG = Object.freeze({
  supabaseUrl: "",
  supabaseAnonKey: "",
  billingApi: "https://exrtn-billing-staging.ttamlarson.workers.dev"
});
