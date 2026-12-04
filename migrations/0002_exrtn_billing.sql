-- EXRTN subscriptions and billing ledger. No payment-card data is stored here.
CREATE TABLE IF NOT EXISTS exrtn_billing_customers (
  user_id TEXT PRIMARY KEY,
  stripe_customer_id TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS exrtn_subscriptions (
  stripe_subscription_id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  stripe_customer_id TEXT NOT NULL,
  status TEXT NOT NULL,
  price_id TEXT NOT NULL,
  current_period_end INTEGER,
  cancel_at_period_end INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL,
  FOREIGN KEY (user_id) REFERENCES exrtn_billing_customers(user_id)
);
CREATE INDEX IF NOT EXISTS exrtn_subscriptions_user_status
  ON exrtn_subscriptions(user_id, status);
CREATE TABLE IF NOT EXISTS exrtn_billing_events (
  stripe_event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  processed_at TEXT NOT NULL
);
