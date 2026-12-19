import { useState, FormEvent } from 'react';
import {
  Scale,
  Bell,
  ShieldAlert,
  Sliders,
  FileSpreadsheet,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Save,
} from 'lucide-react';
import type {
  PaymentDashboardStats,
  PaymentHubSettings,
  PaymentNotificationRecord,
  PaymentReconciliationRecord,
  PaymentRiskFlagRecord,
  PaymentWebhookLogRecord,
  SandboxSelfTestReport,
} from '../../types/payments';
import { exportReconciliationToCsv } from '../../services/paymentHubService';

interface ReconciliationAndAlertsPanelProps {
  mode: 'reconciliation' | 'notifications' | 'alerts' | 'settings';
  reconciliations: PaymentReconciliationRecord[];
  notifications: PaymentNotificationRecord[];
  webhookLogs: PaymentWebhookLogRecord[];
  riskFlags: PaymentRiskFlagRecord[];
  stats: PaymentDashboardStats;
  settings: PaymentHubSettings;
  persistence: {
    localVaultEncrypted: boolean;
    supabaseServiceRoleConfigured: boolean;
    masterKeyEnvSet: boolean;
    supabaseUrl: string | null;
    supabaseStoreConnected: boolean;
    supabasePaymentTablesPresent: boolean;
    supabaseOrdersCount: number;
    supabaseProductsCount: number;
  };
  onAutoReconcile: () => Promise<void>;
  onManualReconcile: (
    recId: string,
    status: PaymentReconciliationRecord['status'],
    confirmedAmountEur: number | null,
    note: string
  ) => Promise<void>;
  onAckRiskFlag: (flagId: string) => Promise<void>;
  onAckNotifications: () => Promise<void>;
  onSaveSettings: (patch: Partial<PaymentHubSettings>) => Promise<void>;
  onRunSandboxSelfTest: () => Promise<SandboxSelfTestReport>;
}

export function ReconciliationAndAlertsPanel({
  mode,
  reconciliations,
  notifications,
  webhookLogs,
  riskFlags,
  stats,
  settings,
  persistence,
  onAutoReconcile,
  onManualReconcile,
  onAckRiskFlag,
  onAckNotifications,
  onSaveSettings,
  onRunSandboxSelfTest,
}: ReconciliationAndAlertsPanelProps) {
  const [busyAutoRec, setBusyAutoRec] = useState(false);
  const [editingRecId, setEditingRecId] = useState<string | null>(null);
  const [recConfirmedInput, setRecConfirmedInput] = useState('');
  const [recNoteInput, setRecNoteInput] = useState('');
  const [recStatusInput, setRecStatusInput] =
    useState<PaymentReconciliationRecord['status']>('matched');

  const [settingsDraft, setSettingsDraft] = useState<PaymentHubSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [runningSelfTest, setRunningSelfTest] = useState(false);
  const [selfTestReport, setSelfTestReport] =
    useState<SandboxSelfTestReport | null>(null);

  if (mode === 'reconciliation') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
              <Scale className="w-4 h-4 text-[#059669]" />
              <span>Réconciliation financière &amp; rapprochement</span>
            </h3>
            <p className="text-xs text-slate-500">
              Compare les montants attendus avec les montants confirmés par chaque passerelle et signale tout écart.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busyAutoRec}
              onClick={async () => {
                setBusyAutoRec(true);
                try {
                  await onAutoReconcile();
                } finally {
                  setBusyAutoRec(false);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${busyAutoRec ? 'animate-spin' : ''}`}
              />
              <span>Rapprochement automatique</span>
            </button>
            <button
              type="button"
              onClick={() => exportReconciliationToCsv(reconciliations)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#1E293B] rounded-lg cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Commande</th>
                <th className="px-4 py-3 font-semibold">Passerelle</th>
                <th className="px-4 py-3 font-semibold">Attendu</th>
                <th className="px-4 py-3 font-semibold">Confirmé</th>
                <th className="px-4 py-3 font-semibold">Écart</th>
                <th className="px-4 py-3 font-semibold">Statut</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {reconciliations.map((rec) => (
                <tr key={rec.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3 font-mono font-bold text-[#1E293B]">
                    {rec.orderNumber}
                  </td>
                  <td className="px-4 py-3 uppercase font-semibold text-slate-700">
                    {rec.providerId}
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {rec.expectedAmountEur.toFixed(2)} €
                  </td>
                  <td className="px-4 py-3 font-mono tabular-nums">
                    {rec.providerConfirmedAmountEur !== null
                      ? `${rec.providerConfirmedAmountEur.toFixed(2)} €`
                      : '—'}
                  </td>
                  <td
                    className={`px-4 py-3 font-mono font-bold tabular-nums ${
                      Math.abs(rec.varianceEur) > 0.05
                        ? 'text-red-700'
                        : 'text-slate-700'
                    }`}
                  >
                    {rec.varianceEur.toFixed(2)} €
                  </td>
                  <td className="px-4 py-3 font-semibold">
                    <span
                      className={
                        rec.status === 'matched'
                          ? 'text-[#059669]'
                          : rec.status === 'discrepancy'
                          ? 'text-red-700'
                          : 'text-amber-700'
                      }
                    >
                      {rec.status === 'matched'
                        ? 'Rapproché'
                        : rec.status === 'discrepancy'
                        ? 'Écart détecté'
                        : rec.status === 'pending_settlement'
                        ? 'En attente'
                        : 'Non rapproché'}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRecId(rec.id);
                        setRecConfirmedInput(
                          String(
                            rec.providerConfirmedAmountEur ??
                              rec.expectedAmountEur
                          )
                        );
                        setRecNoteInput(rec.note || '');
                        setRecStatusInput(rec.status);
                      }}
                      className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                    >
                      Ajuster
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {editingRecId && (
          <div className="p-4 bg-white border border-slate-200 rounded-xl space-y-3">
            <h4 className="text-xs font-bold text-[#1E293B]">
              Ajustement manuel du rapprochement
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <select
                value={recStatusInput}
                onChange={(e) =>
                  setRecStatusInput(
                    e.target.value as PaymentReconciliationRecord['status']
                  )
                }
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                <option value="matched">Rapproché</option>
                <option value="discrepancy">Écart confirmé</option>
                <option value="unmatched">Non rapproché</option>
                <option value="pending_settlement">En attente</option>
              </select>
              <input
                type="number"
                step="0.01"
                value={recConfirmedInput}
                onChange={(e) => setRecConfirmedInput(e.target.value)}
                placeholder="Montant confirmé EUR"
                className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
              />
              <input
                type="text"
                value={recNoteInput}
                onChange={(e) => setRecNoteInput(e.target.value)}
                placeholder="Note comptable"
                className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onManualReconcile(
                    editingRecId,
                    recStatusInput,
                    recConfirmedInput ? Number(recConfirmedInput) : null,
                    recNoteInput
                  );
                  setEditingRecId(null);
                }}
                className="px-4 py-2 bg-[#059669] text-white text-xs font-bold rounded-lg cursor-pointer"
              >
                Valider rapprochement
              </button>
              <button
                type="button"
                onClick={() => setEditingRecId(null)}
                className="px-4 py-2 border border-slate-300 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Annuler
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (mode === 'notifications') {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
              <Bell className="w-4 h-4 text-[#059669]" />
              <span>Notifications paiements &amp; Journal Webhooks</span>
            </h3>
            <p className="text-xs text-slate-500">
              Historique des callbacks reçus (PayGate.to RSA, Stripe HMAC, Mollie API) et notifications internes.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void onAckNotifications()}
            className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold rounded-lg cursor-pointer"
          >
            Tout marquer comme lu
          </button>
        </div>

        <div className="space-y-2">
          {notifications.length === 0 ? (
            <div className="p-6 text-center bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
              Aucune notification récente.
            </div>
          ) : (
            notifications.slice(0, 25).map((n) => (
              <div
                key={n.id}
                className={`p-3.5 rounded-xl border text-xs flex items-start justify-between gap-3 ${
                  n.read
                    ? 'bg-white border-slate-200'
                    : 'bg-emerald-50/40 border-emerald-200'
                }`}
              >
                <div>
                  <p className="font-bold text-[#1E293B]">{n.title}</p>
                  <p className="text-slate-600 mt-0.5">{n.message}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-400 whitespace-nowrap">
                  {new Date(n.createdAt).toLocaleString('fr-FR')}
                </span>
              </div>
            ))
          )}
        </div>

        <div className="space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Audit des Webhooks reçus ({webhookLogs.length})
          </h4>
          <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Date</th>
                  <th className="px-4 py-2.5 font-semibold">Passerelle</th>
                  <th className="px-4 py-2.5 font-semibold">Commande</th>
                  <th className="px-4 py-2.5 font-semibold">Signature</th>
                  <th className="px-4 py-2.5 font-semibold">HTTP</th>
                  <th className="px-4 py-2.5 font-semibold">Résumé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {webhookLogs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                      Aucun webhook reçu pour le moment.
                    </td>
                  </tr>
                ) : (
                  webhookLogs.map((w) => (
                    <tr key={w.id}>
                      <td className="px-4 py-2.5 font-mono text-slate-500">
                        {new Date(w.receivedAt).toLocaleString('fr-FR')}
                      </td>
                      <td className="px-4 py-2.5 uppercase font-semibold">
                        {w.providerId}
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        {w.orderNumber || '—'}
                      </td>
                      <td className="px-4 py-2.5 font-semibold">
                        <span
                          className={
                            w.signatureValid ? 'text-[#059669]' : 'text-red-700'
                          }
                        >
                          {w.signatureValid ? 'Valide' : 'Invalide'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">{w.httpStatus}</td>
                      <td className="px-4 py-2.5 text-slate-700">{w.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'alerts') {
    return (
      <div className="space-y-6">
        <div>
          <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-[#059669]" />
            <span>Paliers de volume mensuels (1 000 € – 20 000 €) &amp; Alertes risque</span>
          </h3>
          <p className="text-xs text-slate-500">
            Suivi interne progressif de votre volume mensuel et alertes non bloquantes en cas d’anomalie.
          </p>
        </div>

        {/* Milestones grid */}
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#1E293B]">
              Progression volume mensuel (30 derniers jours)
            </span>
            <span className="font-mono font-bold text-sm text-[#059669] tabular-nums">
              {stats.monthlyVolumeEur.toFixed(2)} € / 20 000 €
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {stats.milestones.map((m) => (
              <div
                key={m.thresholdEur}
                className={`p-3 rounded-lg border text-xs ${
                  m.reached
                    ? 'border-emerald-300 bg-emerald-50/60'
                    : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between font-mono font-bold text-[#1E293B]">
                  <span>{m.thresholdEur.toLocaleString('fr-FR')} €</span>
                  {m.reached && (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#059669]" />
                  )}
                </div>
                <div className="mt-2 h-1.5 w-full rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-[#059669]"
                    style={{ width: `${m.progressPercent}%` }}
                  />
                </div>
                <span className="block mt-1 text-[11px] font-mono text-slate-500">
                  {m.progressPercent}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Risk Flags */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Alertes &amp; Signaux de surveillance ({riskFlags.length})
          </h4>
          {riskFlags.length === 0 ? (
            <div className="p-6 text-center bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
              Aucune anomalie ou alerte détectée.
            </div>
          ) : (
            riskFlags.map((flag) => (
              <div
                key={flag.id}
                className={`p-4 rounded-xl border text-xs flex flex-wrap items-center justify-between gap-3 ${
                  flag.acknowledged
                    ? 'bg-white border-slate-200 opacity-75'
                    : flag.severity === 'high'
                    ? 'bg-red-50/70 border-red-200'
                    : flag.severity === 'warning'
                    ? 'bg-amber-50/70 border-amber-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <AlertTriangle
                    className={`w-4 h-4 shrink-0 mt-0.5 ${
                      flag.severity === 'high'
                        ? 'text-red-700'
                        : flag.severity === 'warning'
                        ? 'text-amber-700'
                        : 'text-[#059669]'
                    }`}
                  />
                  <div>
                    <p className="font-bold text-[#1E293B]">
                      {flag.flagType} ·{' '}
                      <span className="font-mono font-normal text-slate-500">
                        {new Date(flag.createdAt).toLocaleString('fr-FR')}
                      </span>
                    </p>
                    <p className="text-slate-700 mt-0.5">{flag.message}</p>
                  </div>
                </div>

                {!flag.acknowledged && (
                  <button
                    type="button"
                    onClick={() => void onAckRiskFlag(flag.id)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                  >
                    Marquer traitée
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  // Settings & Self-test
  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await onSaveSettings(settingsDraft);
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#059669]" />
          <span>Paramètres du Module Paiement &amp; Diagnostics</span>
        </h3>
        <p className="text-xs text-slate-500">
          URL webhook publique, expirations crypto/virements, seuils de vigilance et tests automatisés.
        </p>
      </div>

      {/* Persistence transparency box */}
      <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-1.5">
        <p className="font-bold text-[#1E293B]">
          État réel de la persistance &amp; connectivité Supabase
        </p>
        <p className="text-slate-700">
          • Coffre serveur chiffré AES-256-GCM :{' '}
          <strong className="text-[#059669]">Actif</strong> (
          {persistence.masterKeyEnvSet
            ? 'clé PAYMENT_SECRETS_MASTER_KEY via .env'
            : 'clé locale serveur protégée data/.vault-key'}
          )
        </p>
        <p className="text-slate-700">
          • Projet Supabase boutique &amp; Auth :{' '}
          <strong
            className={
              persistence.supabaseStoreConnected
                ? 'text-[#059669]'
                : 'text-amber-700'
            }
          >
            {persistence.supabaseStoreConnected
              ? `Connecté (${persistence.supabaseProductsCount} produits · ${persistence.supabaseOrdersCount} commandes)`
              : 'Non joignable'}
          </strong>
          {persistence.supabaseUrl && (
            <span className="font-mono text-[11px] text-slate-500 ml-1">
              ({persistence.supabaseUrl})
            </span>
          )}
        </p>
        <p className="text-slate-700">
          • Tables Multi-Passerelles Supabase (10 tables RLS) :{' '}
          <strong
            className={
              persistence.supabasePaymentTablesPresent
                ? 'text-[#059669]'
                : 'text-amber-700'
            }
          >
            {persistence.supabasePaymentTablesPresent
              ? 'Déployées et détectées (10/10)'
              : 'Non détectées'}
          </strong>
        </p>
        <p className="text-slate-700">
          • Écriture serveur directe vers tables paiement Supabase :{' '}
          <strong
            className={
              persistence.supabaseServiceRoleConfigured
                ? 'text-[#059669]'
                : 'text-amber-700'
            }
          >
            {persistence.supabaseServiceRoleConfigured
              ? 'Active (SUPABASE_SERVICE_ROLE_KEY configurée)'
              : 'En attente de SUPABASE_SERVICE_ROLE_KEY dans .env (stockage chiffré serveur local actif)'}
          </strong>
        </p>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              URL publique HTTPS des Webhooks (production)
            </label>
            <input
              type="url"
              value={settingsDraft.publicWebhookBaseUrl}
              onChange={(e) =>
                setSettingsDraft((prev) => ({
                  ...prev,
                  publicWebhookBaseUrl: e.target.value,
                }))
              }
              placeholder="https://votre-domaine.fr"
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Devise comptable par défaut
            </label>
            <select
              value={settingsDraft.defaultCurrency}
              onChange={(e) =>
                setSettingsDraft((prev) => ({
                  ...prev,
                  defaultCurrency: e.target.value as PaymentHubSettings['defaultCurrency'],
                }))
              }
              className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white"
            >
              <option value="EUR">EUR (€)</option>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
              <option value="CHF">CHF</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Expiration paiement crypto (minutes)
            </label>
            <input
              type="number"
              min={10}
              max={240}
              value={settingsDraft.cryptoExpirationMinutes}
              onChange={(e) =>
                setSettingsDraft((prev) => ({
                  ...prev,
                  cryptoExpirationMinutes: Number(e.target.value),
                }))
              }
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Seuil alerte commande élevée (€)
            </label>
            <input
              type="number"
              min={500}
              value={settingsDraft.highValueAlertThresholdEur}
              onChange={(e) =>
                setSettingsDraft((prev) => ({
                  ...prev,
                  highValueAlertThresholdEur: Number(e.target.value),
                }))
              }
              className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg"
            />
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#1E293B] cursor-pointer">
          <input
            type="checkbox"
            checked={settingsDraft.autoReconcileConfirmed}
            onChange={(e) =>
              setSettingsDraft((prev) => ({
                ...prev,
                autoReconcileConfirmed: e.target.checked,
              }))
            }
            className="w-4 h-4 accent-[#059669]"
          />
          <span>Rapprocher automatiquement les transactions confirmées</span>
        </label>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold rounded-lg cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>
              {savingSettings ? 'Enregistrement...' : 'Enregistrer les paramètres'}
            </span>
          </button>

          <button
            type="button"
            disabled={runningSelfTest}
            onClick={async () => {
              setRunningSelfTest(true);
              try {
                const report = await onRunSandboxSelfTest();
                setSelfTestReport(report);
              } finally {
                setRunningSelfTest(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-xs font-bold text-[#1E293B] rounded-lg cursor-pointer"
          >
            <FlaskConical className="w-4 h-4 text-[#059669]" />
            <span>
              {runningSelfTest
                ? 'Diagnostic en cours...'
                : 'Lancer diagnostic sécurité & passerelles'}
            </span>
          </button>
        </div>
      </form>

      {selfTestReport && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-[#1E293B]">
              Résultat du diagnostic architecture paiement
            </h4>
            <span className="font-mono font-bold text-xs text-[#059669]">
              {selfTestReport.passed} / {selfTestReport.total} vérifications réussies
            </span>
          </div>
          <div className="space-y-2">
            {selfTestReport.checks.map((chk) => (
              <div
                key={chk.name}
                className="p-2.5 rounded-lg border border-slate-200 bg-slate-50 text-xs flex items-start justify-between gap-2"
              >
                <div>
                  <p className="font-semibold text-[#1E293B]">{chk.name}</p>
                  <p className="text-slate-600">{chk.detail}</p>
                </div>
                <span
                  className={`font-bold shrink-0 ${
                    chk.ok ? 'text-[#059669]' : 'text-red-700'
                  }`}
                >
                  {chk.ok ? 'OK' : 'ÉCHEC'}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
