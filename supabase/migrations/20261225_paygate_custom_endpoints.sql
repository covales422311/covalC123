-- Migration additive : Paramètres PayGate.to pilotables depuis /admin
-- Compatible avec l'existant : ne supprime ni n'écrase aucune colonne existante.

ALTER TABLE public.payment_settings
  ADD COLUMN IF NOT EXISTS paygate_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS paygate_wallet_polygon TEXT,
  ADD COLUMN IF NOT EXISTS paygate_api_base_url TEXT NOT NULL DEFAULT 'https://api.paygate.to',
  ADD COLUMN IF NOT EXISTS paygate_checkout_domain TEXT NOT NULL DEFAULT 'https://checkout.paygate.to',
  ADD COLUMN IF NOT EXISTS paygate_callback_secret_configured BOOLEAN NOT NULL DEFAULT FALSE;

-- Sécurité : ne jamais exposer payment_settings en lecture publique anonyme.
-- Seul le serveur backend (service_role) lit et met à jour cette table.
ALTER TABLE public.payment_settings ENABLE ROW LEVEL SECURITY;

COMMENT ON COLUMN public.payment_settings.paygate_wallet_polygon IS 'Adresse publique EVM Polygon (0x...) recevant les stablecoins USDC.';
COMMENT ON COLUMN public.payment_settings.paygate_api_base_url IS 'URL HTTPS de l’endpoint API PayGate.to (par défaut https://api.paygate.to).';
COMMENT ON COLUMN public.payment_settings.paygate_checkout_domain IS 'URL HTTPS du domaine checkout Cloudflare Worker marque blanche.';
COMMENT ON COLUMN public.payment_settings.paygate_callback_secret_configured IS 'Indicateur booléen (le secret brut reste chiffré AES-256-GCM dans payment_gateway_secrets).';
