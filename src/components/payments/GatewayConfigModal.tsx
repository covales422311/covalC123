import { useState, FormEvent } from 'react';
import {
  X,
  KeyRound,
  Trash2,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Check,
  ShieldCheck,
} from 'lucide-react';
import type {
  GatewayDescriptor,
  GatewayEnvironment,
  GatewayMaskedView,
  GatewayProviderId,
} from '../../types/payments';

interface GatewayConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  descriptors: GatewayDescriptor[];
  editingGateway: GatewayMaskedView | null;
  publicWebhookBaseUrl: string;
  onSave: (payload: {
    id?: string;
    providerId: GatewayProviderId;
    displayName: string;
    environment: GatewayEnvironment;
    enabled: boolean;
    publicConfig: Record<string, string>;
    secretsToSet: Record<string, string>;
    secretKeysToRemove: string[];
  }) => Promise<void>;
}

export function GatewayConfigModal({
  isOpen,
  onClose,
  descriptors,
  editingGateway,
  publicWebhookBaseUrl,
  onSave,
}: GatewayConfigModalProps) {
  const initialProvider: GatewayProviderId =
    editingGateway?.providerId || descriptors[0]?.providerId || 'paygate';

  const [providerId, setProviderId] = useState<GatewayProviderId>(initialProvider);
  const [displayName, setDisplayName] = useState<string>(
    editingGateway?.displayName ||
      descriptors.find((d) => d.providerId === initialProvider)?.displayName ||
      ''
  );
  const [environment, setEnvironment] = useState<GatewayEnvironment>(
    editingGateway?.environment || 'live'
  );
  const [enabled, setEnabled] = useState<boolean>(editingGateway?.enabled ?? true);
  const [publicConfig, setPublicConfig] = useState<Record<string, string>>(
    () => ({ ...(editingGateway?.publicConfig || {}) })
  );
  const [secretInputs, setSecretInputs] = useState<Record<string, string>>({});
  const [secretKeysToRemove, setSecretKeysToRemove] = useState<string[]>([]);
  const [visibleSecrets, setVisibleSecrets] = useState<Record<string, boolean>>({});
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  if (!isOpen) return null;

  const descriptor =
    descriptors.find((d) => d.providerId === providerId) || descriptors[0];
  const baseOrigin =
    publicWebhookBaseUrl.trim().replace(/\/+$/, '') ||
    (typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000');
  const webhookUrl = `${baseOrigin}/api/payments/webhooks/${providerId}`;
  const isLocalhost =
    baseOrigin.includes('localhost') || baseOrigin.includes('127.0.0.1');

  const handleProviderSwitch = (nextId: GatewayProviderId) => {
    setProviderId(nextId);
    const nextDesc = descriptors.find((d) => d.providerId === nextId);
    if (!editingGateway && nextDesc) {
      setDisplayName(nextDesc.displayName);
      setPublicConfig({});
      setSecretInputs({});
      setSecretKeysToRemove([]);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setIsSaving(true);
    try {
      await onSave({
        id: editingGateway?.id,
        providerId,
        displayName: displayName.trim() || descriptor.displayName,
        environment,
        enabled: descriptor.integrationStatus === 'adapter_scaffold' ? false : enabled,
        publicConfig,
        secretsToSet: secretInputs,
        secretKeysToRemove,
      });
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Impossible d’enregistrer cette passerelle.'
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 bg-white border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="w-5 h-5 text-[#059669] shrink-0" />
            <div className="min-w-0">
              <h3 className="text-base font-bold text-[#1E293B] truncate">
                {editingGateway
                  ? `Configurer ${editingGateway.displayName}`
                  : 'Ajouter une passerelle de paiement'}
              </h3>
              <p className="text-xs text-slate-500">
                Clés secrètes chiffrées côté serveur (AES-256-GCM) et jamais exposées au navigateur.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 sm:p-6 space-y-5">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs font-medium text-red-800 flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {descriptor.integrationStatus === 'adapter_scaffold' && (
            <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-bold">Adaptateur évolutif (non connecté en production)</p>
              <p>
                Vous pouvez préparer et stocker les identifiants de {descriptor.displayName}, mais les paiements réels resteront désactivés tant que le connecteur API dédié n’est pas finalisé.
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Prestataire
              </label>
              <select
                value={providerId}
                disabled={Boolean(editingGateway)}
                onChange={(e) =>
                  handleProviderSwitch(e.target.value as GatewayProviderId)
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
              >
                {descriptors.map((d) => (
                  <option key={d.providerId} value={d.providerId}>
                    {d.displayName}
                    {d.integrationStatus === 'adapter_scaffold'
                      ? ' (Adaptateur évolutif)'
                      : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nom d’affichage interne
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Environnement
              </label>
              <select
                value={environment}
                onChange={(e) =>
                  setEnvironment(e.target.value as GatewayEnvironment)
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="sandbox">Sandbox / Test</option>
                <option value="live">Production (Live)</option>
              </select>
            </div>

            <div className="flex items-end pb-1">
              <label className="inline-flex items-center gap-2.5 text-sm font-semibold text-[#1E293B] cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  disabled={descriptor.integrationStatus === 'adapter_scaffold'}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="w-4 h-4 rounded accent-[#059669]"
                />
                <span>Activer cette passerelle sur le Checkout</span>
              </label>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-4">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Identifiants &amp; Paramètres spécifiques · {descriptor.displayName}
            </h4>

            {descriptor.credentialFields.map((field) => {
              const savedMasked = editingGateway?.maskedSecrets?.[field.key];
              const isMarkedRemoval = secretKeysToRemove.includes(field.key);
              const savedAt = editingGateway?.secretUpdatedAt?.[field.key];

              if (field.secret) {
                return (
                  <div
                    key={field.key}
                    className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/60 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-xs font-semibold text-[#1E293B]">
                        {field.label}{' '}
                        {field.required && (
                          <span className="text-red-600">*</span>
                        )}
                      </label>
                      {savedMasked && !isMarkedRemoval && (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#059669]">
                            <ShieldCheck className="w-3.5 h-3.5" />
                            Enregistrée : {savedMasked}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setSecretKeysToRemove((prev) => [
                                ...prev,
                                field.key,
                              ])
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-red-700 hover:underline cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            Retirer
                          </button>
                        </div>
                      )}
                      {!savedMasked && field.key === 'customCallbackSecret' && (
                        <button
                          type="button"
                          onClick={() => {
                            const bytes = new Uint8Array(24);
                            window.crypto.getRandomValues(bytes);
                            const hex = Array.from(bytes)
                              .map((b) => b.toString(16).padStart(2, '0'))
                              .join('');
                            const token = `pg_cb_${hex}`;
                            setSecretInputs((prev) => ({
                              ...prev,
                              [field.key]: token,
                            }));
                            setVisibleSecrets((prev) => ({
                              ...prev,
                              [field.key]: true,
                            }));
                          }}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] hover:underline cursor-pointer"
                        >
                          <KeyRound className="w-3 h-3" />
                          <span>Générer un jeton sécurisé</span>
                        </button>
                      )}
                      {isMarkedRemoval && (
                        <button
                          type="button"
                          onClick={() =>
                            setSecretKeysToRemove((prev) =>
                              prev.filter((k) => k !== field.key)
                            )
                          }
                          className="text-[11px] font-semibold text-amber-700 hover:underline cursor-pointer"
                        >
                          Annuler la suppression
                        </button>
                      )}
                    </div>

                    <div className="relative">
                      <input
                        type={visibleSecrets[field.key] ? 'text' : 'password'}
                        value={secretInputs[field.key] || ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSecretInputs((prev) => ({
                            ...prev,
                            [field.key]: val,
                          }));
                          if (isMarkedRemoval && val.trim()) {
                            setSecretKeysToRemove((prev) =>
                              prev.filter((k) => k !== field.key)
                            );
                          }
                        }}
                        placeholder={
                          savedMasked && !isMarkedRemoval
                            ? 'Laisser vide pour conserver la clé actuelle, ou coller une nouvelle clé'
                            : field.placeholder
                        }
                        className="w-full px-3 py-2 pr-9 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setVisibleSecrets((prev) => ({
                            ...prev,
                            [field.key]: !prev[field.key],
                          }))
                        }
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {visibleSecrets[field.key] ? (
                          <EyeOff className="w-4 h-4" />
                        ) : (
                          <Eye className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                    {savedAt && !isMarkedRemoval && (
                      <p className="text-[11px] text-slate-500">
                        Dernière mise à jour :{' '}
                        {new Date(savedAt).toLocaleString('fr-FR')}
                      </p>
                    )}
                    {field.helperText && (
                      <p className="text-[11px] text-slate-500">
                        {field.helperText}
                      </p>
                    )}
                  </div>
                );
              }

              if (field.inputType === 'select' && field.options) {
                return (
                  <div key={field.key}>
                    <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                      {field.label}
                    </label>
                    <select
                      value={publicConfig[field.key] || field.options[0]?.value || ''}
                      onChange={(e) =>
                        setPublicConfig((prev) => ({
                          ...prev,
                          [field.key]: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    >
                      {field.options.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                );
              }

              return (
                <div key={field.key}>
                  <label className="block text-xs font-semibold text-[#1E293B] mb-1">
                    {field.label}{' '}
                    {field.required && <span className="text-red-600">*</span>}
                  </label>
                  <input
                    type={field.inputType === 'url' ? 'url' : 'text'}
                    value={publicConfig[field.key] || ''}
                    onChange={(e) =>
                      setPublicConfig((prev) => ({
                        ...prev,
                        [field.key]: e.target.value,
                      }))
                    }
                    placeholder={field.placeholder}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                  />
                  {field.helperText && (
                    <p className="text-[11px] text-slate-500 mt-1">
                      {field.helperText}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Webhook Endpoint Info */}
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#1E293B]">
                URL Callback / Webhook serveur
              </span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(
                    providerId === 'paygate'
                      ? `${baseOrigin}/api/checkout/callback`
                      : webhookUrl
                  );
                  setCopiedWebhook(true);
                  window.setTimeout(() => setCopiedWebhook(false), 2000);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] hover:underline cursor-pointer"
              >
                {copiedWebhook ? (
                  <>
                    <Check className="w-3.5 h-3.5" />
                    Copié
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    Copier l’URL
                  </>
                )}
              </button>
            </div>
            <p className="text-[11px] font-mono text-slate-700 break-all">
              {providerId === 'paygate'
                ? `${baseOrigin}/api/checkout/callback`
                : webhookUrl}
            </p>
            {providerId === 'paygate' && (
              <p className="text-[11px] font-mono text-slate-500 break-all">
                Alias canonique actif : {webhookUrl}
              </p>
            )}
            {isLocalhost && (
              <p className="text-[11px] text-amber-800">
                Environnement local détecté : configurez une URL publique HTTPS dans Paramètres (ou APP_URL) pour recevoir les callbacks externes en production.
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold rounded-lg cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>
                {isSaving ? 'Enregistrement...' : 'Enregistrer la configuration'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
