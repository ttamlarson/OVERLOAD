CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY,email TEXT NOT NULL UNIQUE COLLATE NOCASE,password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,plan TEXT NOT NULL DEFAULT 'free' CHECK(plan IN ('free','premium','lifetime')),stripe_customer_id TEXT UNIQUE,email_verified_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS sessions (id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,token_hash TEXT NOT NULL UNIQUE,expires_at TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS billing_events (id TEXT PRIMARY KEY,provider_event_id TEXT NOT NULL UNIQUE,event_type TEXT NOT NULL,processed_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS account_login_attempts (id TEXT PRIMARY KEY,email TEXT NOT NULL COLLATE NOCASE,ip_hash TEXT NOT NULL,attempted_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS email_tokens (id TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,token_hash TEXT NOT NULL UNIQUE,token_type TEXT NOT NULL CHECK(token_type IN ('verify','reset')),expires_at TEXT NOT NULL,used_at TEXT,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS idx_sessions_account ON sessions(account_id);
CREATE INDEX IF NOT EXISTS idx_billing_customer ON accounts(stripe_customer_id);
CREATE INDEX IF NOT EXISTS idx_account_login_attempts ON account_login_attempts(email,ip_hash,attempted_at);
CREATE INDEX IF NOT EXISTS idx_email_tokens ON email_tokens(token_hash,token_type,expires_at);
