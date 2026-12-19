-- ============================================================================
-- LIBERTY SPORT / FREIHEITSSPORT — Schéma PostgreSQL / Supabase Complet (Gratuit)
-- Tables : users, roles, permissions, role_permissions, categories,
--          products, orders, order_items, invoices, legal_documents, store_settings
-- ============================================================================

-- 1. Configuration globale de la boutique (1 enregistrement singleton id = 'default')
CREATE TABLE IF NOT EXISTS public.store_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  legal JSONB NOT NULL DEFAULT '{}'::jsonb,
  branding JSONB NOT NULL DEFAULT '{}'::jsonb,
  invoice_template JSONB NOT NULL DEFAULT '{}'::jsonb,
  tracking JSONB NOT NULL DEFAULT '{}'::jsonb,
  payments JSONB NOT NULL DEFAULT '{}'::jsonb,
  logistics JSONB NOT NULL DEFAULT '{}'::jsonb,
  suppliers JSONB NOT NULL DEFAULT '[]'::jsonb,
  emailjs JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS branding JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS invoice_template JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS home_layout JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS tracking JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS suppliers JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.store_settings ADD COLUMN IF NOT EXISTS emailjs JSONB NOT NULL DEFAULT '{}'::jsonb;

-- 2. Rôles RBAC, Permissions & Utilisateurs (Clients & Staff)
CREATE TABLE IF NOT EXISTS public.roles (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  label_fr TEXT NOT NULL,
  label_de TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.permissions (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  label_fr TEXT NOT NULL,
  hint TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_id TEXT NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id TEXT NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  granted BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  auth_user_id UUID UNIQUE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  phone TEXT DEFAULT '',
  role_id TEXT NOT NULL DEFAULT 'customer' REFERENCES public.roles(id),
  country_code TEXT NOT NULL DEFAULT 'FR',
  preferred_locale TEXT NOT NULL DEFAULT 'fr' CHECK (preferred_locale IN ('fr', 'de', 'en')),
  two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  garage_models JSONB NOT NULL DEFAULT '[]'::jsonb,
  addresses JSONB NOT NULL DEFAULT '[]'::jsonb,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed rôles & permissions standard (idempotent)
INSERT INTO public.roles (id, code, label_fr, label_de, description) VALUES
  ('role_root', 'admin_general', 'Admin Général (Direction)', 'Hauptadministrator', 'Accès complet système, RBAC, finance, catalogue et éditeur universel'),
  ('role_stock', 'stock', 'Responsable Stock & Logistique', 'Lager & Logistik', 'Gestion du catalogue, imports CSV, réapprovisionnement et bons de préparation'),
  ('role_compta', 'comptabilite', 'Comptabilité & Finance', 'Buchhaltung', 'Accès factures FR/DE, TVA, rapprochements bancaires et export comptable'),
  ('role_support', 'support', 'Support Client & SAV', 'Kundensupport', 'Consultation commandes, suivi colis et assistance client (CA masqué)'),
  ('customer', 'customer', 'Client E-commerce', 'Kunde', 'Compte client standard avec garage virtuel et factures')
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.permissions (id, code, label_fr, hint) VALUES
  ('perm_view_orders', 'viewOrders', 'Consulter les commandes', 'Lecture commandes et bons de préparation'),
  ('perm_edit_orders', 'editOrders', 'Modifier les statuts commandes', 'Expédition et statut de paiement'),
  ('perm_hide_rev', 'hideRevenue', 'Masquer le chiffre d’affaires', 'Confidentialité des montants'),
  ('perm_hide_cat', 'hideCatalog', 'Masquer le catalogue', 'Restreindre la vue catalogue'),
  ('perm_edit_cat', 'editCatalog', 'Modifier catalogue & Import CSV', 'CRUD produits et mapping CSV/Excel'),
  ('perm_xp', 'manageXpAkontche', 'Module XP AKONTCHE & Sourcing IA', 'Ajout rapide et sourcing'),
  ('perm_cust', 'viewCustomers', 'Consulter les données clients', 'Adresses et historiques'),
  ('perm_brand', 'manageBranding', 'Éditeur Universel & Studio PDF', 'Textes, médias, thème, factures'),
  ('perm_settings', 'manageSettings', 'Paramètres légaux FR/DE & logistique', 'Mentions, Impressum, TVA, transport'),
  ('perm_pay', 'managePayments', 'Gestion des Passerelles Paiement', 'SEPA, PayGate USDC, remboursements'),
  ('perm_comms', 'manageCommunications', 'Workflow Emails T1-T4', 'Notifications automatiques')
ON CONFLICT (id) DO NOTHING;

-- 3. Catégories et Sous-catégories (500 à 2 000+ produits)
CREATE TABLE IF NOT EXISTS public.categories (
  id TEXT PRIMARY KEY,
  parent_id TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
  slug TEXT UNIQUE NOT NULL,
  universe TEXT NOT NULL CHECK (universe IN ('ebikes', 'quadricycles', 'scooters', 'electric_scooters', 'evolutive', 'accessories')),
  name_fr TEXT NOT NULL,
  name_de TEXT NOT NULL DEFAULT '',
  name_en TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_dropship_default BOOLEAN NOT NULL DEFAULT FALSE
);

ALTER TABLE public.categories DROP CONSTRAINT IF EXISTS categories_universe_check;
ALTER TABLE public.categories ADD CONSTRAINT categories_universe_check
  CHECK (universe IN ('ebikes', 'quadricycles', 'scooters', 'electric_scooters', 'evolutive', 'accessories'));

INSERT INTO public.categories (id, parent_id, slug, universe, name_fr, name_de, name_en, sort_order, is_dropship_default) VALUES
  ('cat-ebikes', NULL, 'velos-electriques', 'ebikes', 'Vélos Électriques (VAE)', 'E-Bikes & Pedelecs', 'Electric Bikes', 1, FALSE),
  ('cat-vtt', 'cat-ebikes', 'vtt-electriques', 'ebikes', 'VTT Électriques', 'E-Mountainbikes', 'Electric MTB', 2, FALSE),
  ('cat-cargo', 'cat-ebikes', 'velos-cargo', 'ebikes', 'Vélos-Cargo', 'Lastenräder (Cargo)', 'Cargo E-Bikes', 3, FALSE),
  ('cat-biporteur', 'cat-cargo', 'biporteurs', 'ebikes', 'Biporteurs Électriques', 'Einspur-Lastenräder', '2-Wheel Cargo', 4, FALSE),
  ('cat-triporteur', 'cat-cargo', 'triporteurs', 'ebikes', 'Triporteurs Électriques', 'Dreirad-Lastenräder', '3-Wheel Cargo', 5, FALSE),
  ('cat-poussette', 'cat-ebikes', 'velos-poussettes', 'evolutive', 'Vélos-Poussettes & Familiaux', 'Kinderwagen-Bikes', 'Stroller Bikes', 6, FALSE),
  ('cat-remorque', 'cat-ebikes', 'remorques-velo', 'accessories', 'Remorques & Attelages', 'Fahrradanhänger', 'Bike Trailers', 7, FALSE),
  ('cat-vsp', NULL, 'voitures-sans-permis-l6e', 'quadricycles', 'Voitures Sans Permis Électriques (VSP L6e)', 'Leichtkraftfahrzeuge L6e (45 km/h)', 'Licence-Free EV (L6e)', 8, TRUE),
  ('cat-scooters', NULL, 'trottinettes-electriques', 'scooters', 'Trottinettes Électriques', 'E-Scooter', 'Electric Scooters', 9, FALSE),
  ('cat-electric-scooters', NULL, 'scooters-electriques', 'electric_scooters', 'Scooters Électriques', 'Elektroroller (50/125ccm)', 'Electric Mopeds', 10, FALSE),
  ('cat-elec-scoot-50', 'cat-electric-scooters', 'scooters-urbains-50cc', 'electric_scooters', 'Scooters Urbains 50cc équiv.', 'Elektroroller 50ccm (L1e)', 'Urban Mopeds 50cc Equiv.', 11, FALSE),
  ('cat-elec-scoot-125', 'cat-electric-scooters', 'scooters-125cc', 'electric_scooters', 'Scooters 125cc équiv.', 'Elektroroller 125ccm (L3e)', 'Maxi-Scooters 125cc Equiv.', 12, FALSE),
  ('cat-elec-scoot-acc', 'cat-electric-scooters', 'accessoires-batteries-scooters', 'electric_scooters', 'Accessoires & Batteries Scooters', 'Roller-Zubehör & Akkus', 'Moped Accessories & Batteries', 13, FALSE),
  ('cat-evolutive', NULL, 'engins-evolutifs', 'evolutive', 'Engins de Déplacement Évolutifs', 'Mitwachsende Mobilität', 'Evolutive Mobility', 14, FALSE),
  ('cat-accessories', NULL, 'accessoires-pieces', 'accessories', 'Accessoires & Pièces', 'Zubehör & Ersatzteile', 'Accessories & Parts', 15, FALSE)
ON CONFLICT (id) DO NOTHING;

-- 4. Catalogue Produits Étendu (HT, TVA, TTC, EAN, Marque, Dimensions, Vidéo, Dropship)
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  sku TEXT UNIQUE NOT NULL,
  ean TEXT,
  brand TEXT,
  category TEXT NOT NULL CHECK (category IN ('ebikes', 'quadricycles', 'scooters', 'electric_scooters', 'evolutive', 'accessories')),
  sub_category TEXT,
  category_id TEXT REFERENCES public.categories(id) ON DELETE SET NULL,
  name JSONB NOT NULL,
  subtitle JSONB NOT NULL,
  description JSONB NOT NULL,
  price_ht_eur NUMERIC(10, 2),
  vat_rate_percent NUMERIC(5, 2) NOT NULL DEFAULT 20.00,
  price_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  weight_kg NUMERIC(8, 2) NOT NULL DEFAULT 1,
  dimensions TEXT,
  image TEXT NOT NULL,
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  video_url TEXT,
  is_dropship BOOLEAN NOT NULL DEFAULT FALSE,
  mode_expedition TEXT NOT NULL DEFAULT 'stock_propre' CHECK (mode_expedition IN ('stock_propre', 'dropshipping')),
  email_fabricant TEXT,
  in_stock BOOLEAN NOT NULL DEFAULT TRUE,
  stock_count INTEGER NOT NULL DEFAULT 0,
  reserve_stock_count INTEGER NOT NULL DEFAULT 10,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 4.8,
  review_count INTEGER NOT NULL DEFAULT 0,
  homologation JSONB NOT NULL,
  delivery_window JSONB NOT NULL,
  warranty JSONB NOT NULL,
  highlights JSONB NOT NULL,
  color_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  battery_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  specs JSONB NOT NULL DEFAULT '[]'::jsonb,
  reviews JSONB NOT NULL DEFAULT '[]'::jsonb,
  compatibilite_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  supplier_id TEXT,
  supplier_contact_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Migration sûre si la table products existe déjà depuis une version antérieure
ALTER TABLE public.products DROP CONSTRAINT IF EXISTS products_category_check;
ALTER TABLE public.products ADD CONSTRAINT products_category_check
  CHECK (category IN ('ebikes', 'quadricycles', 'scooters', 'electric_scooters', 'evolutive', 'accessories'));
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS ean TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS brand TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS sub_category TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS category_id TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS price_ht_eur NUMERIC(10, 2);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS vat_rate_percent NUMERIC(5, 2) NOT NULL DEFAULT 20.00;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS dimensions TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS video_url TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_dropship BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS mode_expedition TEXT NOT NULL DEFAULT 'stock_propre';
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS email_fabricant TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS reserve_stock_count INTEGER NOT NULL DEFAULT 10;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS compatibilite_tags JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS original_price_eur NUMERIC(10, 2);
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS extra_categories JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS is_bulky BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS supplier_id TEXT;
ALTER TABLE public.products ADD COLUMN IF NOT EXISTS supplier_contact_url TEXT;

-- 5. Commandes Clients & Lignes de Commande
CREATE TABLE IF NOT EXISTS public.orders (
  order_number TEXT PRIMARY KEY,
  user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  transaction_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  provider TEXT NOT NULL,
  payment_plan TEXT NOT NULL CHECK (payment_plan IN ('full', 'deposit30')),
  payment_status TEXT NOT NULL CHECK (payment_status IN ('En attente de virement bancaire', 'En attente de règlement', 'En attente de virement', 'Acompte payé', 'Payé intégralement')),
  fulfillment_status TEXT NOT NULL CHECK (
    fulfillment_status IN ('En préparation', 'Sur réservation (15 j.)', 'Expédiée', 'Livrée')
  ),
  currency TEXT NOT NULL DEFAULT 'EUR',
  delivery_mode TEXT NOT NULL CHECK (delivery_mode IN ('pickup', 'local_courier', 'shipping')),
  total_weight_kg NUMERIC(10, 2) NOT NULL DEFAULT 0,
  items_excl_vat_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  vat_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.2000,
  vat_amount_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  delivery_fee_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  registration_fee_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  bulky_surcharge_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  discount_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  promo_code_applied TEXT,
  grand_total_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  paid_now_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  balance_on_delivery_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  customer JSONB NOT NULL,
  shipping_address JSONB
);

ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_payment_status_check;
ALTER TABLE public.orders ADD CONSTRAINT orders_payment_status_check
  CHECK (payment_status IN ('En attente de virement bancaire', 'En attente de règlement', 'En attente de virement', 'Acompte payé', 'Payé intégralement'));
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS user_id UUID;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS registration_fee_eur NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS bulky_surcharge_eur NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS discount_eur NUMERIC(10, 2) NOT NULL DEFAULT 0;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS promo_code_applied TEXT;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS shipping_address JSONB;

CREATE TABLE IF NOT EXISTS public.order_items (
  id BIGSERIAL PRIMARY KEY,
  order_number TEXT NOT NULL REFERENCES public.orders(order_number) ON DELETE CASCADE,
  product_id TEXT REFERENCES public.products(id) ON DELETE SET NULL,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  variant_label TEXT NOT NULL DEFAULT '',
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price_ttc_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  is_reservation BOOLEAN NOT NULL DEFAULT FALSE,
  supplier_id TEXT
);

ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS product_id TEXT;
ALTER TABLE public.order_items ADD COLUMN IF NOT EXISTS supplier_id TEXT;

-- 6. Factures & Documents PDF générés (Conformité FR 20 % / DE 19 %)
CREATE TABLE IF NOT EXISTS public.invoices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number TEXT UNIQUE NOT NULL,
  order_number TEXT NOT NULL REFERENCES public.orders(order_number) ON DELETE CASCADE,
  locale TEXT NOT NULL DEFAULT 'fr' CHECK (locale IN ('fr', 'de', 'en')),
  country_code TEXT NOT NULL DEFAULT 'FR',
  subtotal_ht_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  vat_rate NUMERIC(5, 4) NOT NULL DEFAULT 0.2000,
  vat_amount_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total_ttc_eur NUMERIC(10, 2) NOT NULL DEFAULT 0,
  picking_slip_generated BOOLEAN NOT NULL DEFAULT FALSE,
  issued_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Documents Légaux Multilingues (FR / DE Impressum / RGPD-DSGVO / CGV Dropshipping & VSP)
CREATE TABLE IF NOT EXISTS public.legal_documents (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL CHECK (slug IN ('mentions', 'impressum_de', 'cgv', 'shipping_returns', 'privacy')),
  locale TEXT NOT NULL CHECK (locale IN ('fr', 'de', 'en')),
  country_scope TEXT NOT NULL DEFAULT 'FR_DE',
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (slug, locale)
);

-- 8. Campagnes Promotionnelles Saisonnières Automatiques
CREATE TABLE IF NOT EXISTS public.campagnes_saisonnieres (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  subtitle TEXT NOT NULL DEFAULT '',
  season_type TEXT NOT NULL DEFAULT 'noel',
  badge_text TEXT NOT NULL DEFAULT 'OFFRE SPÉCIALE',
  promo_code TEXT NOT NULL DEFAULT '',
  discount_percent NUMERIC(5, 2) NOT NULL DEFAULT 0,
  banner_image_url TEXT,
  banner_gradient_from TEXT NOT NULL DEFAULT '#064e3b',
  banner_gradient_to TEXT NOT NULL DEFAULT '#047857',
  start_date TIMESTAMPTZ,
  end_date TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  promoted_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.campagnes_saisonnieres ADD COLUMN IF NOT EXISTS season_type TEXT NOT NULL DEFAULT 'noel';
ALTER TABLE public.campagnes_saisonnieres ADD COLUMN IF NOT EXISTS badge_text TEXT NOT NULL DEFAULT 'OFFRE SPÉCIALE';
ALTER TABLE public.campagnes_saisonnieres ADD COLUMN IF NOT EXISTS banner_gradient_from TEXT NOT NULL DEFAULT '#064e3b';
ALTER TABLE public.campagnes_saisonnieres ADD COLUMN IF NOT EXISTS banner_gradient_to TEXT NOT NULL DEFAULT '#047857';
ALTER TABLE public.campagnes_saisonnieres ADD COLUMN IF NOT EXISTS promoted_product_ids JSONB NOT NULL DEFAULT '[]'::jsonb;

-- 9. Modèles d'E-mails Transactionnels Éditables (Accusé réception, Virement bancaire, Newsletter Double Opt-in)
CREATE TABLE IF NOT EXISTS public.email_templates (
  template_key TEXT PRIMARY KEY CHECK (template_key IN ('order_ack', 'bank_transfer', 'newsletter_optin')),
  subject TEXT NOT NULL DEFAULT '',
  body_html TEXT NOT NULL DEFAULT '',
  legal_footer_html TEXT NOT NULL DEFAULT '',
  bank_holder TEXT,
  bank_iban TEXT,
  bank_bic TEXT,
  bank_account_number TEXT,
  bank_code TEXT,
  bank_name TEXT,
  legal_notice_text TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS body_html TEXT NOT NULL DEFAULT '';
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS legal_footer_html TEXT NOT NULL DEFAULT '';
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS bank_holder TEXT;
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS bank_iban TEXT;
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS bank_bic TEXT;
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS bank_account_number TEXT;
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS bank_code TEXT;
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS bank_name TEXT;
ALTER TABLE public.email_templates ADD COLUMN IF NOT EXISTS legal_notice_text TEXT;

-- 10. Abonnés Newsletter Double Opt-in
CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
  email TEXT PRIMARY KEY,
  id TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'confirmed', 'unsubscribed')),
  token TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'footer',
  subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  confirmed_at TIMESTAMPTZ
);

ALTER TABLE public.newsletter_subscribers ADD COLUMN IF NOT EXISTS id TEXT NOT NULL DEFAULT '';
ALTER TABLE public.newsletter_subscribers ADD COLUMN IF NOT EXISTS token TEXT NOT NULL DEFAULT '';
ALTER TABLE public.newsletter_subscribers ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'footer';
ALTER TABLE public.newsletter_subscribers ADD COLUMN IF NOT EXISTS subscribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

-- Indexation haute performance pour catalogue 500 à 2 000+ produits
CREATE INDEX IF NOT EXISTS idx_products_category ON public.products(category);
CREATE INDEX IF NOT EXISTS idx_products_sub_category ON public.products(sub_category);
CREATE INDEX IF NOT EXISTS idx_products_brand ON public.products(brand);
CREATE INDEX IF NOT EXISTS idx_products_ean ON public.products(ean);
CREATE INDEX IF NOT EXISTS idx_products_stock ON public.products(in_stock, stock_count);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_number ON public.order_items(order_number);
CREATE INDEX IF NOT EXISTS idx_invoices_order_number ON public.invoices(order_number);
CREATE INDEX IF NOT EXISTS idx_campagnes_dates ON public.campagnes_saisonnieres(is_active, start_date, end_date);

-- Activer Row Level Security (RLS)
ALTER TABLE public.store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invoices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campagnes_saisonnieres ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;

-- Politiques de lecture publique storefront (catalogue, catégories, config publique, documents légaux, campagnes)
DROP POLICY IF EXISTS "Public read products" ON public.products;
CREATE POLICY "Public read products" ON public.products FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read categories" ON public.categories;
CREATE POLICY "Public read categories" ON public.categories FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read settings" ON public.store_settings;
CREATE POLICY "Public read settings" ON public.store_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read legal_documents" ON public.legal_documents;
CREATE POLICY "Public read legal_documents" ON public.legal_documents FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read campagnes_saisonnieres" ON public.campagnes_saisonnieres;
CREATE POLICY "Public read campagnes_saisonnieres" ON public.campagnes_saisonnieres FOR SELECT USING (true);

-- Sécurité RLS : Toutes les écritures sensibles (commandes, produits, paramètres, factures, modèles emails, abonnés)
-- transitent exclusivement par les routes serveur (/api/...) via SUPABASE_SERVICE_ROLE_KEY (qui contourne RLS côté serveur).
-- Les clés publiques navigateur (VITE_SUPABASE_PUBLISHABLE_KEY / VITE_SUPABASE_ANON_KEY) restent strictement en lecture seule (SELECT).
DROP POLICY IF EXISTS "Allow storefront order creation" ON public.orders;
DROP POLICY IF EXISTS "Allow storefront order items creation" ON public.order_items;
DROP POLICY IF EXISTS "Admin full access orders" ON public.orders;
DROP POLICY IF EXISTS "Admin full access products" ON public.products;
DROP POLICY IF EXISTS "Admin full access settings" ON public.store_settings;
DROP POLICY IF EXISTS "Admin full access invoices" ON public.invoices;

-- 11. Stockage Médias Cloud (Supabase Storage public bucket 'media' en repli automatique si Cloudinary absent)
INSERT INTO storage.buckets (id, name, public)
VALUES ('media', 'media', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read media bucket" ON storage.objects;
CREATE POLICY "Public read media bucket" ON storage.objects
  FOR SELECT USING (bucket_id = 'media');
