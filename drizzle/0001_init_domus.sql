-- ============================================================================
-- DOMUS · Migración 0001: Esquema Financiero Completo (Centavos BIGINT + Archivo)
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS household_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('tony', 'loli')),
  webauthn_credential_id TEXT,
  webauthn_public_key TEXT,
  webauthn_counter INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS pluggy_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES household_members(id) ON DELETE CASCADE,
  institution_code TEXT NOT NULL,
  institution_name TEXT NOT NULL,
  institution_cnpj TEXT NOT NULL,
  priority_rank INTEGER NOT NULL,
  lifecycle_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (lifecycle_status IN ('ACTIVE', 'ARCHIVED')),
  pluggy_item_id TEXT UNIQUE,
  client_id_enc TEXT,
  client_secret_enc TEXT,
  iv_hex TEXT,
  auth_tag_hex TEXT,
  last_synced_at TIMESTAMPTZ,
  consent_expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_conn_member_rank ON pluggy_connections(member_id, priority_rank);

CREATE TABLE IF NOT EXISTS accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES pluggy_connections(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES household_members(id) ON DELETE CASCADE,
  pluggy_account_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  account_type TEXT NOT NULL CHECK (account_type IN ('CHECKING', 'SAVINGS', 'CREDIT_CARD', 'PAYMENT')),
  lifecycle_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (lifecycle_status IN ('ACTIVE', 'ARCHIVED')),
  balance_cents BIGINT NOT NULL,
  credit_limit_cents BIGINT NOT NULL DEFAULT 0,
  available_limit_cents BIGINT NOT NULL DEFAULT 0,
  overdraft_used_cents BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credit_card_bills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  pluggy_bill_id TEXT NOT NULL UNIQUE,
  closing_date DATE NOT NULL,
  due_date DATE NOT NULL,
  total_amount_cents BIGINT NOT NULL,
  minimum_payment_cents BIGINT NOT NULL DEFAULT 0,
  paid_amount_cents BIGINT NOT NULL DEFAULT 0,
  finance_charges_cents BIGINT NOT NULL DEFAULT 0,
  assigned_cycle_id TEXT NOT NULL,
  is_paid_full BOOLEAN NOT NULL DEFAULT false
);

CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  is_fixed BOOLEAN NOT NULL DEFAULT false,
  irpf_deductible_type TEXT NOT NULL DEFAULT 'NONE' CHECK (irpf_deductible_type IN ('NONE', 'HEALTH', 'EDUCATION', 'PGBL')),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS budget_limits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  effective_from_cycle TEXT NOT NULL,
  limit_cents BIGINT NOT NULL,
  warn_threshold_pct INTEGER NOT NULL DEFAULT 80,
  UNIQUE(category_id, effective_from_cycle)
);

CREATE TABLE IF NOT EXISTS transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id UUID NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  bill_id UUID REFERENCES credit_card_bills(id) ON DELETE SET NULL,
  pluggy_tx_id TEXT NOT NULL UNIQUE,
  tx_date DATE NOT NULL,
  amount_cents BIGINT NOT NULL,
  description_raw TEXT NOT NULL,
  description_clean TEXT NOT NULL,
  mcc_code TEXT,
  counterparty_hmac TEXT,
  counterparty_masked TEXT,
  counterparty_doc_masked TEXT,
  flow_kind TEXT NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  installment_num INTEGER,
  installment_total INTEGER,
  needs_review BOOLEAN NOT NULL DEFAULT false,
  cycle_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_tx_cycle ON transactions(cycle_id, tx_date);
CREATE INDEX IF NOT EXISTS idx_tx_hmac ON transactions(counterparty_hmac);

CREATE TABLE IF NOT EXISTS financial_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  target_cents BIGINT NOT NULL,
  target_date DATE,
  is_emergency_fund BOOLEAN NOT NULL DEFAULT false,
  emergency_months INTEGER NOT NULL DEFAULT 6,
  monthly_contribution_target_cents BIGINT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS investments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id UUID NOT NULL REFERENCES pluggy_connections(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES household_members(id) ON DELETE CASCADE,
  pluggy_inv_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  asset_class TEXT NOT NULL,
  gross_cents BIGINT NOT NULL,
  net_cents BIGINT NOT NULL,
  indexer TEXT NOT NULL,
  rate_bps INTEGER NOT NULL,
  admin_fee_bps INTEGER NOT NULL DEFAULT 0,
  is_tax_exempt BOOLEAN NOT NULL DEFAULT false,
  liquidity_days INTEGER NOT NULL DEFAULT 0,
  maturity_date DATE,
  goal_id UUID REFERENCES financial_goals(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS investment_valuations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  investment_id UUID NOT NULL REFERENCES investments(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  gross_cents BIGINT NOT NULL,
  net_cents BIGINT NOT NULL,
  UNIQUE(investment_id, snapshot_date)
);

CREATE TABLE IF NOT EXISTS payroll_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES household_members(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  institution_code TEXT NOT NULL,
  matcher_pattern TEXT NOT NULL,
  expected_cents BIGINT NOT NULL,
  is_extraordinary_clt BOOLEAN NOT NULL DEFAULT false,
  effective_from_cycle TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS pix_memory_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  counterparty_hmac TEXT NOT NULL UNIQUE,
  display_alias TEXT NOT NULL,
  masked_doc TEXT NOT NULL,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  flow_kind TEXT NOT NULL,
  hit_count INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS credit_score_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES household_members(id) ON DELETE CASCADE,
  cycle_id TEXT NOT NULL,
  recorded_at DATE NOT NULL,
  serasa_score INTEGER NOT NULL CHECK (serasa_score BETWEEN 0 AND 1000),
  spc_score INTEGER NOT NULL CHECK (spc_score BETWEEN 0 AND 1000),
  positivo_score INTEGER NOT NULL CHECK (positivo_score BETWEEN 0 AND 1000),
  utilization_bps_snapshot INTEGER NOT NULL,
  attribution_summary JSONB NOT NULL,
  UNIQUE(member_id, cycle_id)
);

CREATE TABLE IF NOT EXISTS raw_open_finance_vault (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source TEXT NOT NULL,
  external_id TEXT NOT NULL UNIQUE,
  payload_compressed_base64 TEXT NOT NULL,
  ingested_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS irpf_annual_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tax_year INTEGER NOT NULL,
  member_id UUID NOT NULL REFERENCES household_members(id) ON DELETE CASCADE,
  bens_direitos_json JSONB NOT NULL,
  exempt_yields_cents BIGINT NOT NULL,
  taxable_exclusive_yields_cents BIGINT NOT NULL,
  deductible_expenses_json JSONB NOT NULL,
  frozen_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(tax_year, member_id)
);

CREATE TABLE IF NOT EXISTS macro_series (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  series_code TEXT NOT NULL,
  ref_date DATE NOT NULL,
  value_numeric NUMERIC(12, 6) NOT NULL,
  UNIQUE(series_code, ref_date)
);

CREATE TABLE IF NOT EXISTS br_holidays (
  holiday_date DATE PRIMARY KEY,
  name TEXT NOT NULL,
  year INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS cycle_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cycle_id TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('hogar', 'tony', 'loli')),
  payload_json JSONB NOT NULL,
  computed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(cycle_id, scope)
);

CREATE TABLE IF NOT EXISTS push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id UUID NOT NULL REFERENCES household_members(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth_key TEXT NOT NULL,
  device_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
