import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LayoutDashboard,
  PlugZap,
  KeyRound,
  CreditCard,
  ListOrdered,
  ShoppingBag,
  RotateCcw,
  Landmark,
  Coins,
  Scale,
  Bell,
  ShieldAlert,
  Sliders,
  Plus,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Edit3,
  Power,
  Activity,
} from 'lucide-react';
import type {
  GatewayEnvironment,
  GatewayMaskedView,
  GatewayProviderId,
  PaymentHubOverview,
  PaymentHubSettings,
  PaymentReconciliationRecord,
} from '../../types/payments';
import {
  ackNotificationsApi,
  ackRiskFlagApi,
  autoReconcileApi,
  confirmBankTransferAdminApi,
  confirmCryptoAdminApi,
  createGatewayConfigApi,
  deleteGatewayConfigApi,
  fetchPaymentHubOverview,
  manualReconcileApi,
  refundTransactionApi,
  runSandboxSelfTestApi,
  saveHubSettingsApi,
  testGatewayConnectionApi,
  togglePaymentMethodApi,
  updateGatewayConfigApi,
  verifyTransactionAdminApi,
} from '../../services/paymentHubService';
import { GatewayConfigModal } from './GatewayConfigModal';
import { TransactionsLedgerPanel } from './TransactionsLedgerPanel';
import { BankAndCryptoPanel } from './BankAndCryptoPanel';
import { ReconciliationAndAlertsPanel } from './ReconciliationAndAlertsPanel';

export type PaymentHubSubSection =
  | 'dashboard'
  | 'gateways'
  | 'api_config'
  | 'methods'
  | 'transactions'
  | 'orders'
  | 'refunds'
  | 'bank_transfers'
  | 'crypto'
  | 'reconciliation'
  | 'notifications'
  | 'alerts'
  | 'settings';

interface PaymentManagementModuleProps {
  adminToken: string;
  initialSection?: PaymentHubSubSection;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const NAV_ITEMS: {
  id: PaymentHubSubSection;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: 'dashboard', label: 'Tableau de bord', icon: LayoutDashboard },
  { id: 'gateways', label: 'Passerelles', icon: PlugZap },
  { id: 'api_config', label: 'Configuration API', icon: KeyRound },
  { id: 'methods', label: 'Méthodes de paiement', icon: CreditCard },
  { id: 'transactions', label: 'Transactions', icon: ListOrdered },
  { id: 'orders', label: 'Commandes', icon: ShoppingBag },
  { id: 'refunds', label: 'Remboursements', icon: RotateCcw },
  { id: 'bank_transfers', label: 'Virements bancaires', icon: Landmark },
  { id: 'crypto', label: 'Paiements crypto', icon: Coins },
  { id: 'reconciliation', label: 'Réconciliation', icon: Scale },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'alerts', label: 'Alertes', icon: ShieldAlert },
  { id: 'settings', label: 'Paramètres', icon: Sliders },
];

export function PaymentManagementModule({
  adminToken,
  initialSection,
  onNotify,
  onError,
}: PaymentManagementModuleProps) {
  const [section, setSection] = useState<PaymentHubSubSection>(
    initialSection || 'dashboard'
  );
  const [overview, setOverview] = useState<PaymentHubOverview | null>(null);

  useEffect(() => {
    if (initialSection) {
      setSection(initialSection);
    }
  }, [initialSection]);
  const [loading, setLoading] = useState(true);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingGateway, setEditingGateway] =
    useState<GatewayMaskedView | null>(null);

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const loadOverview = useCallback(async () => {
    try {
      const data = await fetchPaymentHubOverview(adminToken);
      setOverview(data);
    } catch (err) {
      onErrorRef.current(
        err instanceof Error
          ? err.message
          : 'Impossible de charger Gestion des Paiements.'
      );
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const handleSaveGateway = async (payload: {
    id?: string;
    providerId: GatewayProviderId;
    displayName: string;
    environment: GatewayEnvironment;
    enabled: boolean;
    publicConfig: Record<string, string>;
    secretsToSet: Record<string, string>;
    secretKeysToRemove: string[];
  }) => {
    if (payload.id) {
      const res = await updateGatewayConfigApi(adminToken, payload.id, payload);
      onNotify(
        res.validationError
          ? `Passerelle enregistrée (${res.validationError})`
          : `Configuration ${res.gateway.displayName} mise à jour.`
      );
    } else {
      const res = await createGatewayConfigApi(adminToken, payload);
      onNotify(
        res.validationError
          ? `Passerelle ajoutée (${res.validationError})`
          : `Passerelle ${res.gateway.displayName} ajoutée.`
      );
    }
    await loadOverview();
  };

  const handleTestGateway = async (gw: GatewayMaskedView) => {
    setTestingId(gw.id);
    try {
      const out = await testGatewayConnectionApi(adminToken, gw.id);
      if (out.result.ok) {
        onNotify(out.result.message);
      } else {
        onError(out.result.message);
      }
      await loadOverview();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erreur test connexion.');
    } finally {
      setTestingId(null);
    }
  };

  const handleToggleGatewayEnabled = async (gw: GatewayMaskedView) => {
    try {
      await updateGatewayConfigApi(adminToken, gw.id, {
        providerId: gw.providerId,
        enabled: !gw.enabled,
      });
      onNotify(
        `${gw.displayName} ${!gw.enabled ? 'activée' : 'désactivée'}.`
      );
      await loadOverview();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erreur changement statut.');
    }
  };

  const handleDeleteGateway = async (gw: GatewayMaskedView) => {
    try {
      await deleteGatewayConfigApi(adminToken, gw.id);
      onNotify(`Passerelle ${gw.displayName} supprimée.`);
      await loadOverview();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erreur suppression.');
    }
  };

  if (loading || !overview) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
        Chargement du module central « Gestion des Paiements »...
      </div>
    );
  }

  const { stats } = overview;

  return (
    <div className="space-y-4">
      {/* Module Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B]">
            GESTION DES PAIEMENTS
          </h2>
          <p className="text-xs text-slate-500">
            Architecture multi-passerelles modulaire (PayGate.to, Stripe, Mollie, PayPal, Virement SEPA, Crypto Direct + adaptateurs PayMeGate, OxaPay, Plisio, NOWPayments, BTCPay) · Volume cible 1 000 € – 20 000 €/mois.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadOverview()}
            className="inline-flex items-center gap-1.5 px-3 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#1E293B] rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setEditingGateway(null);
              setModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold rounded-lg cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Ajouter une passerelle</span>
          </button>
        </div>
      </div>

      {/* Main Split SaaS Workspace: Left Nav + Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-2 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = section === item.id;
            const badgeCount =
              item.id === 'alerts'
                ? stats.unacknowledgedAlertsCount
                : item.id === 'notifications'
                ? stats.unreadNotificationsCount
                : 0;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1E293B] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {badgeCount > 0 && (
                  <span
                    className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        <div className="lg:col-span-9 min-w-0">
          {/* 1. TABLEAU DE BORD */}
          {section === 'dashboard' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Volume Jour / Semaine
                  </span>
                  <p className="text-lg font-mono font-bold text-[#1E293B] mt-1 tabular-nums">
                    {stats.dailyVolumeEur.toFixed(0)} € · {stats.weeklyVolumeEur.toFixed(0)} €
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Volume Mensuel (30 j.)
                  </span>
                  <p className="text-lg font-mono font-bold text-[#059669] mt-1 tabular-nums">
                    {stats.monthlyVolumeEur.toFixed(2)} €
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Taux de succès / Panier moyen
                  </span>
                  <p className="text-lg font-mono font-bold text-[#1E293B] mt-1 tabular-nums">
                    {stats.successRatePercent} % · {stats.averageBasketEur.toFixed(0)} €
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-xl p-4">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Net après frais estimés
                  </span>
                  <p className="text-lg font-mono font-bold text-[#1E293B] mt-1 tabular-nums">
                    {stats.totalNetEur.toFixed(2)} €
                  </p>
                  <span className="text-[11px] text-slate-500 font-mono">
                    Frais : {stats.totalEstimatedFeesEur.toFixed(2)} €
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Santé des Passerelles
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection('api_config')}
                      className="text-xs font-semibold text-[#059669] hover:underline cursor-pointer"
                    >
                      Configurer clés API →
                    </button>
                  </div>
                  <p className="text-sm font-bold text-[#1E293B]">
                    {stats.activeGatewaysCount} passerelle(s) active(s) ·{' '}
                    {stats.activeMethodsCount} méthode(s) active(s)
                  </p>
                  <p className="text-xs text-slate-600">
                    Confirmées : {stats.confirmedCount} · En attente :{' '}
                    {stats.pendingCount} · Échouées/Expirées : {stats.failedCount}{' '}
                    · Remboursé : {stats.totalRefundedEur.toFixed(2)} €
                  </p>
                </div>

                <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Objectifs internes mensuels (1k – 20k €)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setSection('alerts')}
                      className="text-xs font-semibold text-[#059669] hover:underline cursor-pointer"
                    >
                      Voir paliers →
                    </button>
                  </div>
                  <p className="text-sm font-bold text-[#1E293B]">
                    {stats.nextMilestoneEur
                      ? `Prochain palier : ${stats.nextMilestoneEur.toLocaleString(
                          'fr-FR'
                        )} €`
                      : 'Tous les paliers mensuels (20 000 €) atteints'}
                  </p>
                  <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                    <div
                      className="h-full bg-[#059669]"
                      style={{
                        width: `${Math.min(
                          100,
                          (stats.monthlyVolumeEur / 20000) * 100
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 2 & 3. PASSERELLES & CONFIGURATION DES PASSERELLES ET CLÉS API */}
          {(section === 'gateways' || section === 'api_config') && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-[#1E293B]">
                    {section === 'api_config'
                      ? 'CONFIGURATION DES PASSERELLES ET CLÉS API'
                      : 'Passerelles de paiement installées'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Ajoutez, modifiez, remplacez ou supprimez les clés API et testez chaque connexion en direct. Les secrets ne sont jamais renvoyés en clair.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingGateway(null);
                    setModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nouvelle passerelle / API</span>
                </button>
              </div>

              {/* Focused PayGate.to Pilotage Cockpit */}
              {(() => {
                const pg = overview.gateways.find((g) => g.providerId === 'paygate');
                if (!pg) return null;
                const hasWallet = Boolean((pg.publicConfig?.payoutWalletPolygon || '').trim());
                const apiUrl = (pg.publicConfig?.apiBaseUrl || '').trim() || 'https://api.paygate.to';
                const checkoutUrl =
                  (pg.publicConfig?.checkoutDomain || '').trim() || 'https://checkout.paygate.to';
                const hasToken = Boolean(pg.maskedSecrets?.customCallbackSecret);
                return (
                  <div className="bg-slate-900 text-white border border-slate-700 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                          Pilotage Express · PayGate.to (Carte → USDC Polygon → Banque)
                        </p>
                        <h4 className="text-sm font-bold mt-0.5">
                          4 paramètres clés + interrupteur Actif/Inactif (100 % sans code)
                        </h4>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingGateway(pg);
                            setModalOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          <span>Configurer PayGate.to</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleGatewayEnabled(pg)}
                          className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                            pg.enabled
                              ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30'
                              : 'bg-white/10 border-white/20 text-slate-200 hover:bg-white/20'
                          }`}
                        >
                          <Power className="w-3.5 h-3.5" />
                          <span>{pg.enabled ? 'Actif' : 'Inactif'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                      <div className="bg-white/5 border border-white/10 rounded-lg p-3 space-y-1">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          1. Wallet USDC Polygon
                        </p>
                        <p
                          className={`font-mono text-[11px] truncate ${
                            hasWallet ? 'text-emerald-300' : 'text-amber-300'
                          }`}
                        >
                          {hasWallet
                            ? pg.publicConfig.payoutWalletPolygon
                            : 'À renseigner (0x...)'}
                        </p>
                      </div>
                      <div className="bg-white/5 border border-white/10 rounded-lg p-3 space-y-1">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          2. Endpoint API Dédié
                        </p>
                        <p className="font-mono text-[11px] text-slate-100 truncate">
                          {apiUrl}
                        </p>
                      </div>
                      <div className="bg-white/5 border border-white/10 rounded-lg p-3 space-y-1">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          3. Domaine Cloudflare Worker
                        </p>
                        <p className="font-mono text-[11px] text-slate-100 truncate">
                          {checkoutUrl}
                        </p>
                      </div>
                      <div className="bg-white/5 border border-white/10 rounded-lg p-3 space-y-1">
                        <p className="text-[10px] uppercase tracking-wider text-slate-400">
                          4. Jeton Secret Callback
                        </p>
                        <p
                          className={`font-mono text-[11px] truncate ${
                            hasToken ? 'text-emerald-300' : 'text-slate-300'
                          }`}
                        >
                          {hasToken
                            ? pg.maskedSecrets.customCallbackSecret
                            : 'RSA-2048 seul (recommandé : ajouter)'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {(['live_implemented', 'adapter_scaffold'] as const).map((groupKind) => {
                const groupGateways = overview.gateways.filter(
                  (gw) => gw.integrationStatus === groupKind
                );
                if (groupGateways.length === 0) return null;
                return (
                  <div key={groupKind} className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        {groupKind === 'live_implemented'
                          ? `Passerelles prêtes à configurer et activer (${groupGateways.length})`
                          : `Passerelles modulaires préparées — adaptateurs évolutifs (${groupGateways.length})`}
                      </h4>
                      {groupKind === 'adapter_scaffold' && (
                        <span className="text-[11px] text-amber-800 font-medium">
                          Clés préparables à l’avance · jamais affichées côté client tant que l’API n’est pas finalisée
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {groupGateways.map((gw) => {
                        const desc = overview.descriptors.find(
                          (d) => d.providerId === gw.providerId
                        );
                        const maskedEntries = Object.entries(gw.maskedSecrets || {});
                        return (
                          <div
                            key={gw.id}
                            className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 flex flex-col justify-between"
                          >
                            <div className="space-y-2.5">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <div className="flex items-center gap-2">
                                    <h4 className="text-sm font-bold text-[#1E293B]">
                                      {gw.displayName}
                                    </h4>
                                    <span className="font-mono text-[10px] uppercase text-slate-500">
                                      {gw.environment}
                                    </span>
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {desc?.shortDesc}
                                  </p>
                                </div>

                                <span
                                  className={`inline-flex items-center gap-1 text-xs font-semibold shrink-0 ${
                                    gw.enabled && gw.configStatus !== 'unconfigured'
                                      ? 'text-[#059669]'
                                      : gw.configStatus === 'test_failed'
                                      ? 'text-red-700'
                                      : gw.integrationStatus === 'adapter_scaffold'
                                      ? 'text-amber-700'
                                      : 'text-slate-500'
                                  }`}
                                >
                                  {gw.enabled && gw.configStatus !== 'unconfigured' ? (
                                    <CheckCircle2 className="w-3.5 h-3.5" />
                                  ) : (
                                    <AlertCircle className="w-3.5 h-3.5" />
                                  )}
                                  {gw.integrationStatus === 'adapter_scaffold'
                                    ? 'Adaptateur préparé'
                                    : gw.enabled
                                    ? 'Active'
                                    : gw.configStatus === 'test_passed'
                                    ? 'Test OK (inactive)'
                                    : gw.configStatus === 'unconfigured'
                                    ? 'Non configurée'
                                    : 'Désactivée'}
                                </span>
                              </div>

                              {/* Public & Masked keys preview */}
                              <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 space-y-1 text-[11px]">
                                {Object.entries(gw.publicConfig || {})
                                  .filter(([, v]) => Boolean(v))
                                  .slice(0, 3)
                                  .map(([k, v]) => (
                                    <div
                                      key={k}
                                      className="flex justify-between gap-2 font-mono"
                                    >
                                      <span className="text-slate-500">{k}:</span>
                                      <span className="text-slate-800 truncate max-w-[200px]">
                                        {v}
                                      </span>
                                    </div>
                                  ))}
                                {maskedEntries.map(([k, masked]) => (
                                  <div
                                    key={k}
                                    className="flex justify-between gap-2 font-mono"
                                  >
                                    <span className="text-slate-500">{k}:</span>
                                    <span className="text-[#059669] font-semibold">
                                      {masked}
                                    </span>
                                  </div>
                                ))}
                                {Object.keys(gw.publicConfig || {}).filter(
                                  (k) => Boolean(gw.publicConfig[k])
                                ).length === 0 &&
                                  maskedEntries.length === 0 && (
                                    <span className="text-slate-400">
                                      Aucun identifiant saisi pour le moment.
                                    </span>
                                  )}
                              </div>

                              {gw.lastCheckMessage && (
                                <p
                                  className={`text-[11px] ${
                                    gw.lastCheckOk
                                      ? 'text-[#059669]'
                                      : 'text-amber-800'
                                  }`}
                                >
                                  <Activity className="w-3 h-3 inline mr-1" />
                                  {gw.lastCheckMessage}
                                  {gw.lastCheckedAt &&
                                    ` (${new Date(gw.lastCheckedAt).toLocaleTimeString(
                                      'fr-FR'
                                    )})`}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingGateway(gw);
                                  setModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>
                                  {gw.integrationStatus === 'adapter_scaffold'
                                    ? 'Préparer / Clés'
                                    : 'Configurer / Clés'}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={testingId === gw.id}
                                onClick={() => void handleTestGateway(gw)}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-[#1E293B] cursor-pointer"
                              >
                                <RefreshCw
                                  className={`w-3.5 h-3.5 ${
                                    testingId === gw.id ? 'animate-spin' : ''
                                  }`}
                                />
                                <span>Tester la connexion</span>
                              </button>

                              {gw.integrationStatus === 'live_implemented' && (
                                <button
                                  type="button"
                                  onClick={() => void handleToggleGatewayEnabled(gw)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-[11px] font-semibold text-slate-700 cursor-pointer"
                                >
                                  <Power className="w-3.5 h-3.5" />
                                  <span>{gw.enabled ? 'Désactiver' : 'Activer'}</span>
                                </button>
                              )}

                              {!gw.id.endsWith('_default') && (
                                <button
                                  type="button"
                                  onClick={() => void handleDeleteGateway(gw)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-[11px] font-semibold cursor-pointer ml-auto"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  <span>Supprimer</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 4. MÉTHODES DE PAIEMENT */}
          {section === 'methods' && (
            <div className="space-y-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className="text-base font-bold text-[#1E293B]">
                  Méthodes de paiement par catégorie
                </h3>
                <p className="text-xs text-slate-500">
                  Une méthode ne s’affiche côté client que si sa passerelle parente est active et valablement configurée.
                </p>
              </div>

              <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Méthode</th>
                      <th className="px-4 py-3 font-semibold">Catégorie</th>
                      <th className="px-4 py-3 font-semibold">Réseau / Actif</th>
                      <th className="px-4 py-3 font-semibold">Passerelle</th>
                      <th className="px-4 py-3 font-semibold text-right">
                        Activation
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {overview.methods.map((m) => {
                      const gw = overview.gateways.find(
                        (g) => g.id === m.gatewayId
                      );
                      return (
                        <tr key={m.id}>
                          <td className="px-4 py-3 font-semibold text-[#1E293B]">
                            {m.label}
                          </td>
                          <td className="px-4 py-3 uppercase text-slate-600">
                            {m.category}
                          </td>
                          <td className="px-4 py-3 font-mono text-slate-700">
                            {m.assetSymbol || m.network
                              ? `${m.assetSymbol || ''} · ${m.network || ''}`
                              : 'Standard'}
                          </td>
                          <td className="px-4 py-3 text-slate-600">
                            {gw?.displayName || m.providerId}{' '}
                            {!gw?.enabled && (
                              <span className="text-[11px] text-amber-700">
                                (passerelle inactive)
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <input
                              type="checkbox"
                              checked={m.enabled}
                              onChange={async (e) => {
                                try {
                                  await togglePaymentMethodApi(
                                    adminToken,
                                    m.id,
                                    e.target.checked
                                  );
                                  onNotify(`Méthode "${m.label}" mise à jour.`);
                                  await loadOverview();
                                } catch (err) {
                                  onError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Erreur activation.'
                                  );
                                }
                              }}
                              className="w-4 h-4 accent-[#059669] cursor-pointer"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 5, 6, 7. TRANSACTIONS, COMMANDES, REMBOURSEMENTS */}
          {(section === 'transactions' ||
            section === 'orders' ||
            section === 'refunds') && (
            <TransactionsLedgerPanel
              mode={section}
              transactions={overview.transactions}
              events={overview.events}
              refunds={overview.refunds}
              onVerifyTransaction={async (txId) => {
                const res = await verifyTransactionAdminApi(adminToken, txId);
                onNotify(res.message);
                await loadOverview();
              }}
              onRefundTransaction={async (txId, amountEur, reason) => {
                await refundTransactionApi(adminToken, txId, amountEur, reason);
                onNotify('Remboursement traité.');
                await loadOverview();
              }}
            />
          )}

          {/* 8, 9. VIREMENTS BANCAIRES & PAIEMENTS CRYPTO */}
          {(section === 'bank_transfers' || section === 'crypto') && (
            <BankAndCryptoPanel
              mode={section}
              transactions={overview.transactions}
              onConfirmBankTransfer={async (txId, note) => {
                await confirmBankTransferAdminApi(adminToken, txId, note);
                onNotify('Virement confirmé manuellement.');
                await loadOverview();
              }}
              onConfirmCrypto={async (txId, txHash, confirmations) => {
                await confirmCryptoAdminApi(
                  adminToken,
                  txId,
                  txHash,
                  confirmations
                );
                onNotify('Paiement crypto confirmé.');
                await loadOverview();
              }}
            />
          )}

          {/* 10, 11, 12, 13. RÉCONCILIATION, NOTIFICATIONS, ALERTES, PARAMÈTRES */}
          {(section === 'reconciliation' ||
            section === 'notifications' ||
            section === 'alerts' ||
            section === 'settings') && (
            <ReconciliationAndAlertsPanel
              mode={section}
              reconciliations={overview.reconciliations}
              notifications={overview.notifications}
              webhookLogs={overview.webhookLogs}
              riskFlags={overview.riskFlags}
              stats={overview.stats}
              settings={overview.settings}
              persistence={overview.persistence}
              onAutoReconcile={async () => {
                const out = await autoReconcileApi(adminToken);
                onNotify(
                  `Rapprochement auto : ${out.matchedCount} rapprochée(s), ${out.discrepancyCount} écart(s).`
                );
                await loadOverview();
              }}
              onManualReconcile={async (
                recId: string,
                status: PaymentReconciliationRecord['status'],
                confirmedAmountEur: number | null,
                note: string
              ) => {
                await manualReconcileApi(
                  adminToken,
                  recId,
                  status,
                  confirmedAmountEur,
                  note
                );
                onNotify('Ligne de réconciliation mise à jour.');
                await loadOverview();
              }}
              onAckRiskFlag={async (flagId) => {
                await ackRiskFlagApi(adminToken, flagId);
                await loadOverview();
              }}
              onAckNotifications={async () => {
                await ackNotificationsApi(adminToken);
                await loadOverview();
              }}
              onSaveSettings={async (patch: Partial<PaymentHubSettings>) => {
                await saveHubSettingsApi(adminToken, patch);
                onNotify('Paramètres de paiement enregistrés.');
                await loadOverview();
              }}
              onRunSandboxSelfTest={async () => {
                return runSandboxSelfTestApi(adminToken);
              }}
            />
          )}
        </div>
      </div>

      {modalOpen && (
        <GatewayConfigModal
          isOpen={modalOpen}
          onClose={() => {
            setModalOpen(false);
            setEditingGateway(null);
          }}
          descriptors={overview.descriptors}
          editingGateway={editingGateway}
          publicWebhookBaseUrl={overview.settings.publicWebhookBaseUrl}
          onSave={handleSaveGateway}
        />
      )}
    </div>
  );
}
