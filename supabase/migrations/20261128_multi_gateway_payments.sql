-- ============================================================================
-- LIBERTY SPORT / FREIHEITSSPORT — Architecture Multi-Passerelles (Additive)
-- Migration strictement additive : aucune table ou donnée existante modifiée
-- ============================================================================

-- 1. Passerelles de paiement configurées (métadonnées non sensibles uniquement)
CREATE TABLE IF NOT EXISTS public.payment_gateways (
  id TEXT PRIMARY KEY,
  provider_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('card_wallet', 'bank_transfer', 'crypto', 'multi')),
  integration_status TEXT NOT NULL DEFAULT 'ready_for_config' CHECK (
    integration_status IN ('integrated', 'ready_for_config', 'adapter_scaffold')
  ),
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  mode TEXT NOT NULL DEFAULT 'sandbox' CHECK (mode IN ('sandbox', 'test', 'live')),
  config_status TEXT NOT NULL DEFAULT 'incomplete' CHECK (
    config_status IN ('active', 'inactive', 'incomplete', 'error', 'test_passed')
  ),
  public_config JSONB NOT NULL DEFAULT '{}'::jsonb,
  supported_methods JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_checked_at TIMESTAMPTZ,
  last_check_ok BOOLEAN,
  last_check_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Coffre de secrets serveur (aucune politique publique : accès service_role uniquement)
CREATE TABLE IF NOT EXISTS public.payment_gateway_secrets (
  gateway_id TEXT PRIMARY KEY REFERENCES public.payment_gateways(id) ON DELETE CASCADE,
  encrypted_payload TEXT NOT NULL,
  masked_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
  key_version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Méthodes de paiement activables par passerelle
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id TEXT PRIMARY KEY,
  gateway_id TEXT NOT NULL REFERENCES public.payment_gateways(id) ON DELETE CASCADE,
  method_code TEXT NOT NULL,
  label TEXT NOT NULL,
  family TEXT NOT NULL CHECK (family IN ('card', 'wallet', 'bank_transfer', 'crypto')),
  network TEXT,
  enabled BOOLEAN NOT NULL DEFAULT FALSE,
  currencies JSONB NOT NULL DEFAULT '["EUR"]'::jsonb,
  fee_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
  fee_fixed_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (gateway_id, method_code, network)
);

-- 4. Transactions multi-passerelles avec idempotence stricte
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL REFERENCES public.orders(order_number) ON DELETE RESTRICT,
  idempotency_key TEXT UNIQUE NOT NULL,
  gateway_id TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  method_code TEXT NOT NULL,
  payment_family TEXT NOT NULL CHECK (payment_family IN ('card', 'wallet', 'bank_transfer', 'crypto')),
  status TEXT NOT NULL CHECK (
    status IN (
      'pending', 'initiated', 'confirmed', 'failed', 'cancelled', 'expired',
      'refund_requested', 'refund_processing', 'refunded', 'partially_refunded', 'disputed'
    )
  ),
  amount_expected NUMERIC(12, 2) NOT NULL CHECK (amount_expected >= 0),
  amount_received NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (amount_received >= 0),
  fee_estimated NUMERIC(12, 2) NOT NULL DEFAULT 0,
  fee_actual NUMERIC(12, 2),
  net_amount NUMERIC(12, 2),
  currency TEXT NOT NULL DEFAULT 'EUR',
  external_reference TEXT,
  checkout_url TEXT,
  customer_email TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  verified_server_side BOOLEAN NOT NULL DEFAULT FALSE,
  crypto_details JSONB,
  bank_transfer_details JSONB,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  expires_at TIMESTAMPTZ,
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Journal immuable des événements et changements de statut
CREATE TABLE IF NOT EXISTS public.payment_events (
  id BIGSERIAL PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES public.payment_transactions(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  event_type TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  actor TEXT NOT NULL DEFAULT 'system',
  message TEXT NOT NULL,
  payload_sanitized JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Remboursements
CREATE TABLE IF NOT EXISTS public.payment_refunds (
  id TEXT PRIMARY KEY,
  transaction_id TEXT NOT NULL REFERENCES public.payment_transactions(id) ON DELETE CASCADE,
  order_number TEXT NOT NULL,
  provider_id TEXT NOT NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  currency TEXT NOT NULL DEFAULT 'EUR',
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('requested', 'processing', 'completed', 'failed')),
  external_refund_id TEXT,
  requested_by TEXT NOT NULL DEFAULT 'admin',
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Réconciliation financière
CREATE TABLE IF NOT EXISTS public.payment_reconciliation (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL,
  transaction_id TEXT NOT NULL REFERENCES public.payment_transactions(id) ON DELETE CASCADE,
  expected_amount_eur NUMERIC(12, 2) NOT NULL,
  received_amount_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  fees_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  refunded_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  net_settled_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  variance_eur NUMERIC(12, 2) NOT NULL DEFAULT 0,
  reconciliation_status TEXT NOT NULL CHECK (
    reconciliation_status IN ('pending', 'matched_auto', 'matched_manual', 'discrepancy')
  ),
  notes TEXT,
  reconciled_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Paramètres globaux du module de paiement
CREATE TABLE IF NOT EXISTS public.payment_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  default_currency TEXT NOT NULL DEFAULT 'EUR',
  crypto_expiration_minutes INTEGER NOT NULL DEFAULT 45,
  bank_transfer_expiration_days INTEGER NOT NULL DEFAULT 7,
  volume_alert_thresholds_eur JSONB NOT NULL DEFAULT '[1000,3000,5000,10000,15000,20000]'::jsonb,
  anomaly_high_amount_eur NUMERIC(12, 2) NOT NULL DEFAULT 12000,
  auto_reconcile_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  webhook_base_url TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Journaux bruts sécurisés des webhooks reçus
CREATE TABLE IF NOT EXISTS public.payment_webhook_logs (
  id BIGSERIAL PRIMARY KEY,
  provider_id TEXT NOT NULL,
  transaction_id TEXT,
  order_number TEXT,
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  http_status INTEGER NOT NULL DEFAULT 200,
  processing_status TEXT NOT NULL,
  error_message TEXT,
  headers_sanitized JSONB NOT NULL DEFAULT '{}'::jsonb,
  payload_sanitized JSONB NOT NULL DEFAULT '{}'::jsonb,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Alertes risques et anomalies (non bloquantes)
CREATE TABLE IF NOT EXISTS public.payment_risk_flags (
  id TEXT PRIMARY KEY,
  transaction_id TEXT REFERENCES public.payment_transactions(id) ON DELETE SET NULL,
  order_number TEXT,
  flag_type TEXT NOT NULL,
  severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  description TEXT NOT NULL,
  acknowledged BOOLEAN NOT NULL DEFAULT FALSE,
  acknowledged_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Index de performance
CREATE INDEX IF NOT EXISTS idx_pay_tx_order ON public.payment_transactions(order_number);
CREATE INDEX IF NOT EXISTS idx_pay_tx_status_created ON public.payment_transactions(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pay_tx_provider ON public.payment_transactions(provider_id);
CREATE INDEX IF NOT EXISTS idx_pay_events_tx ON public.payment_events(transaction_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pay_webhooks_provider ON public.payment_webhook_logs(provider_id, received_at DESC);
CREATE INDEX IF NOT EXISTS idx_pay_risk_ack ON public.payment_risk_flags(acknowledged, created_at DESC);

-- Activation stricte du Row Level Security (RLS) sur toutes les nouvelles tables
ALTER TABLE public.payment_gateways ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_gateway_secrets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_reconciliation ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_webhook_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_risk_flags ENABLE ROW LEVEL SECURITY;

-- Lecture publique strictement limitée aux passerelles/méthodes actives (sans aucun secret)
DROP POLICY IF EXISTS "Public read active payment gateways" ON public.payment_gateways;
CREATE POLICY "Public read active payment gateways" ON public.payment_gateways
  FOR SELECT USING (enabled = TRUE);

DROP POLICY IF EXISTS "Public read active payment methods" ON public.payment_methods;
CREATE POLICY "Public read active payment methods" ON public.payment_methods
  FOR SELECT USING (enabled = TRUE);

-- Les tables sensibles (secrets, transactions, événements, remboursements, réconciliation,
-- logs webhooks, risques) n'ont AUCUNE politique ouverte à anon : elles sont accessibles
-- uniquement via le rôle serveur service_role ou des Edge Functions authentifiées.
