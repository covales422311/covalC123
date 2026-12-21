import { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BellRing,
  Building2,
  Cpu,
  CreditCard,
  Database,
  DownloadCloud,
  Eraser,
  Film,
  Globe,
  LayoutDashboard,
  LayoutTemplate,
  Mail,
  Package,
  RefreshCw,
  Search,
  ShoppingCart,
  Sliders,
  Tag,
  TrendingUp,
  Truck,
  UserCog,
  Users,
  Wallet,
} from 'lucide-react';
import type { AdminStockAlert, Product } from '../../types/store';
import {
  PARENT_CATEGORY_ORDER,
  getParentCategoryLabel,
} from '../../data/taxonomy';
import { safeParseJson } from '../../services/localAdminFallback';

export type AdminModuleTabId =
  | 'overview'
  | 'legal'
  | 'studio'
  | 'home_layout'
  | 'staff'
  | 'comms'
  | 'payments'
  | 'payment_hub'
  | 'logistics'
  | 'catalog_orders'
  | 'catalog_import'
  | 'cleanup'
  | 'campaigns'
  | 'video_flow'
  | 'ai_sourcing';

interface OverviewResponse {
  orders: {
    count: number;
    revenueEur: number | null;
    avgOrderEur: number | null;
    revenueHidden: boolean;
    pendingCount: number;
  } | null;
  catalog: {
    totalProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
    categoryCounts: Record<string, number>;
  } | null;
  alerts: {
    total: number;
    unread: number;
  };
  campaigns: {
    total: number;
    active: number;
  };
  communications: {
    total: number;
    pending: number;
  };
  newsletter: {
    total: number;
    confirmed: number;
  };
  ai: {
    preferredProvider: string;
    models: {
      openrouter: string;
      groq: string;
      gemini: string;
    };
    providers: Array<{
      id: string;
      label: string;
      configured: boolean;
      model: string;
    }>;
  };
  supabaseConnected: boolean;
}

interface AdminOverviewDashboardProps {
  token: string;
  products: Product[];
  stockAlerts: AdminStockAlert[];
  isRoot: boolean;
  hideRevenue: boolean;
  hideCatalog: boolean;
  can: (perm: string) => boolean;
  onNavigateTab: (tab: AdminModuleTabId) => void;
}

interface ModuleCardMeta {
  id: AdminModuleTabId;
  group:
    | 'Catalogue & Sourcing'
    | 'Marketing & Studio'
    | 'Paiements & Logistique'
    | 'Équipe & Légal';
  title: string;
  role: string;
  icon: typeof Package;
  accent: string;
  visible: boolean;
  badge?: string;
}

function formatEurWhole(value: number): string {
  return `${Math.round(value).toLocaleString('fr-FR')} €`;
}

export function AdminOverviewDashboard({
  token,
  products,
  stockAlerts,
  isRoot,
  hideRevenue,
  hideCatalog,
  can,
  onNavigateTab,
}: AdminOverviewDashboardProps) {
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [query, setQuery] = useState('');

  const loadOverview = async () => {
    if (!token || token === 'local-admin-session') return;
    setLoading(true);
    try {
      const res = await fetch('/api/admin/overview', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await safeParseJson<OverviewResponse>(res);
      if (parsed.ok && parsed.data) {
        setData(parsed.data);
      }
    } catch {
      // Fallback metrics computed from props below
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const localCategoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const p of products) {
      counts[p.category] = (counts[p.category] || 0) + 1;
    }
    return counts;
  }, [products]);

  const unreadAlerts =
    data?.alerts.unread ?? stockAlerts.filter((a) => !a.acknowledged).length;
  const totalProducts = data?.catalog?.totalProducts ?? products.length;
  const lowStockCount =
    data?.catalog?.lowStockCount ??
    products.filter((p) => {
      const s = Number(p.reserveStockCount ?? p.stockCount ?? 0);
      return s > 0 && s <= 3;
    }).length;
  const outOfStockCount =
    data?.catalog?.outOfStockCount ??
    products.filter((p) => Number(p.reserveStockCount ?? p.stockCount ?? 0) <= 0)
      .length;
  const categoryCounts = data?.catalog?.categoryCounts ?? localCategoryCounts;

  const activeAiLabel = useMemo(() => {
    if (!data?.ai) return 'Repli local';
    const pref = data.ai.preferredProvider;
    const found = data.ai.providers.find((p) => p.id === pref);
    if (!found) return pref;
    return found.configured ? found.label : `${found.label} (repli local)`;
  }, [data]);

  const modules: ModuleCardMeta[] = useMemo(
    () => [
      {
        id: 'catalog_orders',
        group: 'Catalogue & Sourcing',
        title: 'Catalogue & Commandes',
        role: 'Édition fiches produits, prix fixes, stocks, fournisseurs, révision tarifaire globale et suivi commandes.',
        icon: Package,
        accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        visible: !hideCatalog || can('viewOrders'),
        badge: `${totalProducts} produits`,
      },
      {
        id: 'catalog_import',
        group: 'Catalogue & Sourcing',
        title: 'Importation Catalogue',
        role: 'Extraction multi-plateformes, import CSV/JSON et synchronisation immédiate vers le catalogue et les flux.',
        icon: DownloadCloud,
        accent: 'text-sky-700 bg-sky-50 border-sky-200',
        visible: can('editCatalog') || can('manageXpAkontche'),
      },
      {
        id: 'ai_sourcing',
        group: 'Catalogue & Sourcing',
        title: 'Sourcing & Veille IA',
        role: 'Recherche de modèles et opportunités européennes via routeur IA gratuit (OpenRouter / Groq / Gemini).',
        icon: Globe,
        accent: 'text-indigo-700 bg-indigo-50 border-indigo-200',
        visible: can('manageXpAkontche'),
        badge: activeAiLabel,
      },
      {
        id: 'cleanup',
        group: 'Catalogue & Sourcing',
        title: 'Nettoyage Catalogue',
        role: 'Suppression par lot, vérification des images orphelines et reclassement selon la taxonomie unique.',
        icon: Eraser,
        accent: 'text-rose-700 bg-rose-50 border-rose-200',
        visible: can('editCatalog'),
      },
      {
        id: 'campaigns',
        group: 'Marketing & Studio',
        title: 'Campagnes & Promos',
        role: 'Bannières saisonnières animées dans le Hero, codes promo panier et planification des dates d’activation.',
        icon: Tag,
        accent: 'text-amber-700 bg-amber-50 border-amber-200',
        visible:
          can('manageBranding') || can('manageSettings') || can('editCatalog'),
        badge: data ? `${data.campaigns.active} active(s)` : undefined,
      },
      {
        id: 'home_layout',
        group: 'Marketing & Studio',
        title: 'Mise en page Accueil',
        role: 'Ordre vertical, visibilité, hauteurs et largeurs des blocs principaux de la page d’accueil.',
        icon: LayoutTemplate,
        accent: 'text-teal-700 bg-teal-50 border-teal-200',
        visible: can('manageBranding') || can('manageSettings'),
      },
      {
        id: 'studio',
        group: 'Marketing & Studio',
        title: 'Style & Facturation PDF',
        role: 'Logo, position header, Google Fonts, palette marque et personnalisation des factures PDF.',
        icon: Sliders,
        accent: 'text-violet-700 bg-violet-50 border-violet-200',
        visible: can('manageBranding'),
      },
      {
        id: 'video_flow',
        group: 'Marketing & Studio',
        title: 'Studio Vidéo & Scripts',
        role: 'Génération de scripts et storyboards publicitaires puis rattachement direct au Hero ou aux fiches.',
        icon: Film,
        accent: 'text-fuchsia-700 bg-fuchsia-50 border-fuchsia-200',
        visible:
          can('manageBranding') || can('manageSettings') || can('editCatalog'),
      },
      {
        id: 'comms',
        group: 'Marketing & Studio',
        title: 'Emails & Modèles',
        role: 'Cycle automatique T1 à T4, éditeur HTML sécurisé, virements bancaires et abonnés newsletter.',
        icon: Mail,
        accent: 'text-cyan-700 bg-cyan-50 border-cyan-200',
        visible: can('manageCommunications'),
        badge: data ? `${data.communications.pending} en file` : undefined,
      },
      {
        id: 'payment_hub',
        group: 'Paiements & Logistique',
        title: 'Hub Paiements (11 passerelles)',
        role: 'Transactions, remboursements, virements SEPA, crypto USDC, réconciliation et alertes de risque.',
        icon: Wallet,
        accent: 'text-emerald-700 bg-emerald-50 border-emerald-200',
        visible: can('managePayments'),
      },
      {
        id: 'payments',
        group: 'Paiements & Logistique',
        title: 'Passerelles (Clés API)',
        role: 'Configuration directe des comptes marchands et activation sécurisée des modes de règlement.',
        icon: CreditCard,
        accent: 'text-slate-700 bg-slate-100 border-slate-200',
        visible: can('managePayments'),
      },
      {
        id: 'logistics',
        group: 'Paiements & Logistique',
        title: 'Livraison & Taxes UE',
        role: 'Barèmes transport, seuils de gratuité, TVA européenne et gestion des colis volumineux.',
        icon: Truck,
        accent: 'text-orange-700 bg-orange-50 border-orange-200',
        visible: can('manageSettings'),
      },
      {
        id: 'legal',
        group: 'Équipe & Légal',
        title: 'Identité, Logo & Thème',
        role: 'Raison sociale, coordonnées légales, immatriculation, thème global et médias d’en-tête.',
        icon: Building2,
        accent: 'text-slate-700 bg-slate-100 border-slate-200',
        visible: can('manageSettings'),
      },
      {
        id: 'staff',
        group: 'Équipe & Légal',
        title: 'Gestion du Staff (RBAC)',
        role: 'Comptes collaborateurs, rôles prédéfinis, permissions fines et mots de passe temporaires sécurisés.',
        icon: UserCog,
        accent: 'text-rose-700 bg-rose-50 border-rose-200',
        visible: isRoot,
      },
    ],
    [activeAiLabel, can, data, hideCatalog, isRoot, totalProducts]
  );

  const visibleModules = useMemo(() => {
    const q = query.trim().toLowerCase();
    return modules.filter((m) => {
      if (!m.visible) return false;
      if (!q) return true;
      return (
        m.title.toLowerCase().includes(q) ||
        m.role.toLowerCase().includes(q) ||
        m.group.toLowerCase().includes(q)
      );
    });
  }, [modules, query]);

  const groups: ModuleCardMeta['group'][] = [
    'Catalogue & Sourcing',
    'Marketing & Studio',
    'Paiements & Logistique',
    'Équipe & Légal',
  ];

  const maxCatCount = Math.max(
    1,
    ...PARENT_CATEGORY_ORDER.map((c) => categoryCounts[c] || 0)
  );

  return (
    <div className="space-y-6">
      {/* Executive Header */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#003314] text-white">
              <LayoutDashboard className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#1E293B]">
                Centre de Pilotage Exécutif
              </h2>
              <p className="text-xs text-slate-600">
                Vue consolidée en temps réel du catalogue, des commandes, des campagnes et de l’infrastructure.
              </p>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadOverview()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Actualiser les indicateurs</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Chiffre d’affaires</span>
            <TrendingUp className="w-4 h-4 text-[#059669]" />
          </div>
          <div className="text-2xl font-bold text-[#1E293B] tabular-nums">
            {hideRevenue || data?.orders?.revenueHidden
              ? 'Masqué'
              : data?.orders?.revenueEur != null
              ? formatEurWhole(data.orders.revenueEur)
              : '—'}
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {hideRevenue || data?.orders?.revenueHidden
              ? 'Restriction d’accès équipe'
              : data?.orders?.avgOrderEur != null
              ? `Panier moyen : ${formatEurWhole(data.orders.avgOrderEur)}`
              : 'Synchronisé avec les commandes'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Commandes</span>
            <ShoppingCart className="w-4 h-4 text-sky-600" />
          </div>
          <div className="text-2xl font-bold text-[#1E293B] tabular-nums">
            {data?.orders ? data.orders.count : '—'}
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {data?.orders
              ? `${data.orders.pendingCount} en préparation / attente`
              : 'Accès selon rôle équipe'}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Catalogue actif</span>
            <Package className="w-4 h-4 text-emerald-700" />
          </div>
          <div className="text-2xl font-bold text-[#1E293B] tabular-nums">
            {hideCatalog ? 'Masqué' : totalProducts}
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {hideCatalog
              ? 'Accès catalogue restreint'
              : `${outOfStockCount} rupture(s) · ${lowStockCount} stock bas`}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500">
            <span>Alertes &amp; Campagnes</span>
            {unreadAlerts > 0 ? (
              <BellRing className="w-4 h-4 text-rose-600" />
            ) : (
              <Activity className="w-4 h-4 text-[#059669]" />
            )}
          </div>
          <div className="text-2xl font-bold text-[#1E293B] tabular-nums">
            {unreadAlerts} alerte{unreadAlerts > 1 ? 's' : ''}
          </div>
          <p className="text-[11px] text-slate-500 tabular-nums">
            {data
              ? `${data.campaigns.active} campagne(s) active(s) · ${data.newsletter.confirmed} abonnés`
              : 'Suivi stock en réserve'}
          </p>
        </div>
      </div>

      {/* Category Distribution + System Health */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {!hideCatalog && (
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-[#1E293B]">
                Répartition du catalogue (Taxonomie unique)
              </h3>
              <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {totalProducts} références
              </span>
            </div>
            <div className="space-y-3">
              {PARENT_CATEGORY_ORDER.map((catId) => {
                const count = categoryCounts[catId] || 0;
                const pct = Math.round((count / maxCatCount) * 100);
                return (
                  <div key={catId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">
                        {getParentCategoryLabel(catId, 'fr')}
                      </span>
                      <span className="font-mono font-bold text-[#003314] tabular-nums">
                        {count}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#059669] transition-all duration-300"
                        style={{ width: `${count > 0 ? Math.max(4, pct) : 0}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div
          className={`${
            hideCatalog ? 'lg:col-span-12' : 'lg:col-span-5'
          } bg-white border border-slate-200 rounded-xl p-5 space-y-3.5`}
        >
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-[#1E293B]">
              État opérationnel des services
            </h3>
            <Activity className="w-4 h-4 text-[#059669]" />
          </div>
          <ul className="space-y-2.5 text-xs">
            <li className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
              <span className="flex items-center gap-2 font-semibold text-slate-700">
                <Database className="w-4 h-4 text-emerald-700" />
                Base synchronisée
              </span>
              <span
                className={`font-bold ${
                  data?.supabaseConnected ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {data?.supabaseConnected ? 'Connectée' : 'Mode serveur local'}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
              <span className="flex items-center gap-2 font-semibold text-slate-700">
                <Cpu className="w-4 h-4 text-indigo-700" />
                Routeur IA (modèles gratuits)
              </span>
              <span className="font-semibold text-slate-800 truncate max-w-[170px]">
                {activeAiLabel}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
              <span className="flex items-center gap-2 font-semibold text-slate-700">
                <Users className="w-4 h-4 text-cyan-700" />
                Newsletter (double opt-in)
              </span>
              <span className="font-semibold text-slate-800 tabular-nums">
                {data
                  ? `${data.newsletter.confirmed} / ${data.newsletter.total} confirmés`
                  : '—'}
              </span>
            </li>
            <li className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200/70">
              <span className="flex items-center gap-2 font-semibold text-slate-700">
                <AlertTriangle
                  className={`w-4 h-4 ${
                    unreadAlerts > 0 ? 'text-rose-600' : 'text-emerald-600'
                  }`}
                />
                Alertes stock en réserve
              </span>
              <span
                className={`font-bold tabular-nums ${
                  unreadAlerts > 0 ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {unreadAlerts === 0 ? 'RAS' : `${unreadAlerts} à traiter`}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Searchable Grouped Module Directory */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h3 className="text-base font-bold text-[#1E293B]">
              Annuaire complet des modules d’administration
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Accès rapide classé par domaine métier avec rappel précis du rôle de chaque outil.
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un module..."
              aria-label="Rechercher un module d’administration"
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#059669]"
            />
          </div>
        </div>

        <div className="space-y-6">
          {groups.map((groupName) => {
            const items = visibleModules.filter((m) => m.group === groupName);
            if (items.length === 0) return null;
            return (
              <section key={groupName} className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {groupName}
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
                  {items.map((mod) => {
                    const Icon = mod.icon;
                    return (
                      <button
                        key={mod.id}
                        type="button"
                        onClick={() => onNavigateTab(mod.id)}
                        className="group text-left p-4 rounded-xl border border-slate-200 bg-white hover:border-[#059669] hover:shadow-xs transition-all flex flex-col justify-between gap-3 cursor-pointer"
                      >
                        <div className="space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <span
                              className={`inline-flex items-center justify-center w-9 h-9 rounded-lg border ${mod.accent}`}
                            >
                              <Icon className="w-4 h-4" />
                            </span>
                            {mod.badge && (
                              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 truncate max-w-[140px]">
                                {mod.badge}
                              </span>
                            )}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-[#1E293B] group-hover:text-[#003314] transition-colors">
                              {mod.title}
                            </div>
                            <p className="text-[11px] leading-relaxed text-slate-600 mt-1">
                              {mod.role}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#059669]">
                          Ouvrir le module
                          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>
            );
          })}
          {visibleModules.length === 0 && (
            <p className="text-xs text-slate-500 py-4 text-center">
              Aucun module ne correspond à « {query} ».
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
