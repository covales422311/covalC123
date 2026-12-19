import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Eye,
  Landmark,
  Loader2,
  Mail,
  Save,
  Users,
} from 'lucide-react';
import type {
  EmailTemplateConfig,
  EmailTemplateKey,
  StoreSettings,
} from '../../types/store';
import { safeParseJson } from '../../services/localAdminFallback';

interface EmailTemplatesPanelProps {
  token: string;
  settings: StoreSettings;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

interface SubscriberRow {
  id: string;
  email: string;
  status: 'pending' | 'confirmed';
  source: string;
  subscribedAt: string;
  confirmedAt?: string;
}

const TEMPLATE_VARIABLES: Record<EmailTemplateKey, string[]> = {
  order_ack: [
    '{{companyName}}',
    '{{logoHtml}}',
    '{{firstName}}',
    '{{customerName}}',
    '{{orderNumber}}',
    '{{orderDate}}',
    '{{paymentStatus}}',
    '{{paymentMethod}}',
    '{{deliveryEstimate}}',
    '{{shippingAddress}}',
    '{{itemsRowsHtml}}',
    '{{itemsTotalTtc}}',
    '{{shippingFee}}',
    '{{grandTotalTtc}}',
    '{{orderTrackingUrl}}',
    '{{legalNoticeHtml}}',
  ],
  bank_transfer: [
    '{{companyName}}',
    '{{logoHtml}}',
    '{{firstName}}',
    '{{orderNumber}}',
    '{{grandTotalTtc}}',
    '{{amountDueNow}}',
    '{{bankHolder}}',
    '{{bankIban}}',
    '{{bankBic}}',
    '{{bankAccountNumber}}',
    '{{bankCode}}',
    '{{bankName}}',
    '{{legalFooterHtml}}',
  ],
  newsletter_optin: [
    '{{companyName}}',
    '{{logoHtml}}',
    '{{confirmUrl}}',
    '{{supportEmail}}',
    '{{legalFooterHtml}}',
    '{{storeUrl}}',
  ],
};

export function EmailTemplatesPanel({
  token,
  settings,
  onNotify,
  onError,
}: EmailTemplatesPanelProps) {
  const [templates, setTemplates] = useState<EmailTemplateConfig[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [activeKey, setActiveKey] = useState<EmailTemplateKey>('order_ack');
  const [draft, setDraft] = useState<EmailTemplateConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch('/api/admin/email-templates', {
        headers: { Authorization: `Bearer ${token}` },
      }).then((r) => safeParseJson<{ templates?: EmailTemplateConfig[] }>(r)),
      fetch('/api/admin/newsletter/subscribers', {
        headers: { Authorization: `Bearer ${token}` },
      }).then((r) => safeParseJson<{ subscribers?: SubscriberRow[] }>(r)),
    ])
      .then(([tplRes, subRes]) => {
        if (cancelled) return;
        const list = tplRes.data?.templates || [];
        setTemplates(list);
        const found = list.find((t) => t.templateKey === activeKey) || list[0];
        if (found) setDraft(structuredClone(found));
        setSubscribers(subRes.data?.subscribers || []);
      })
      .catch(() => {
        if (!cancelled) onError('Impossible de charger les modèles d’e-mails.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleSelectKey = (key: EmailTemplateKey) => {
    setActiveKey(key);
    const found = templates.find((t) => t.templateKey === key);
    if (found) setDraft(structuredClone(found));
  };

  const handleSaveTemplate = async (e: FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setSaving(true);
    try {
      const res = await fetch(
        `/api/admin/email-templates/${encodeURIComponent(draft.templateKey)}`,
        {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(draft),
        }
      );
      const parsed = await safeParseJson<{
        template?: EmailTemplateConfig;
        templates?: EmailTemplateConfig[];
        error?: string;
      }>(res);
      if (!res.ok || !parsed.data?.templates) {
        onError(parsed.data?.error || 'Erreur sauvegarde modèle e-mail.');
        return;
      }
      setTemplates(parsed.data.templates);
      if (parsed.data.template) setDraft(structuredClone(parsed.data.template));
      onNotify('Modèle d’e-mail enregistré et synchronisé.');
    } catch {
      onError('Erreur réseau lors de la sauvegarde du modèle.');
    } finally {
      setSaving(false);
    }
  };

  const previewHtml = useMemo(() => {
    if (!draft) return '';
    const sampleVars: Record<string, string> = {
      '{{companyName}}': settings.legal.companyName,
      '{{logoHtml}}': settings.branding.logoUrl
        ? `<img src="${settings.branding.logoUrl}" alt="${settings.legal.companyName}" style="max-height:56px;"/>`
        : `<strong>${settings.legal.companyName}</strong>`,
      '{{firstName}}': 'Jean',
      '{{customerName}}': 'Jean Dupont',
      '{{orderNumber}}': 'CEC-2026-481209',
      '{{orderDate}}': new Date().toLocaleDateString('fr-FR'),
      '{{paymentStatus}}': 'En attente de virement',
      '{{paymentMethod}}': 'Virement Bancaire (SEPA)',
      '{{deliveryEstimate}}': '3 à 6 jours ouvrés',
      '{{shippingAddress}}': '12 Rue de la République, 67600 Sélestat, France',
      '{{itemsRowsHtml}}':
        '<tr><td style="padding:10px;border-bottom:1px solid #e2e8f0;">1 × Vélo Urbain Pro</td><td style="padding:10px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;">1 890,00 €</td></tr>',
      '{{bulkyRowHtml}}': '',
      '{{discountRowHtml}}': '',
      '{{itemsTotalTtc}}': '1 890,00 €',
      '{{shippingFee}}': 'Offert',
      '{{grandTotalTtc}}': '1 890,00 €',
      '{{amountDueNow}}': '1 890,00 €',
      '{{orderTrackingUrl}}': '#suivi',
      '{{legalNoticeHtml}}': (draft.legalNoticeText || '').replace(/\n/g, '<br/>'),
      '{{legalFooterHtml}}': draft.legalFooterHtml,
      '{{bankHolder}}': draft.bankHolder || '',
      '{{bankIban}}': draft.bankIban || '',
      '{{bankBic}}': draft.bankBic || '',
      '{{bankAccountNumber}}': draft.bankAccountNumber || '',
      '{{bankCode}}': draft.bankCode || '',
      '{{bankName}}': draft.bankName || '',
      '{{confirmUrl}}': '#confirm-newsletter',
      '{{supportEmail}}': settings.legal.email,
      '{{storeUrl}}': '/',
    };
    let html = draft.bodyHtml;
    for (const [k, v] of Object.entries(sampleVars)) {
      html = html.split(k).join(v);
    }
    return html;
  }, [draft, settings]);

  const confirmedCount = subscribers.filter((s) => s.status === 'confirmed').length;

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-bold text-[#003314] flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#059669]" />
              <span>Modèles d’E-mails Transactionnels (Resend) &amp; Newsletter</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Personnalisez l’accusé de réception, les coordonnées bancaires de virement et l’e-mail de double opt-in newsletter.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-semibold text-[#003314]">
            <Users className="w-4 h-4 text-[#059669]" />
            <span>
              Newsletter : {confirmedCount} confirmé(s) / {subscribers.length} total
            </span>
          </div>
        </div>

        {/* Template Selector Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['order_ack', '1. Accusé de réception commande'],
              ['bank_transfer', '2. Coordonnées Virement Bancaire'],
              ['newsletter_optin', '3. Newsletter (Double Opt-in)'],
            ] as Array<[EmailTemplateKey, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => handleSelectKey(key)}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                activeKey === key
                  ? 'bg-[#003314] text-white border-[#003314]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading || !draft ? (
          <div className="py-8 text-xs text-slate-500 flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>Chargement des modèles…</span>
          </div>
        ) : (
          <form onSubmit={handleSaveTemplate} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Objet de l&apos;e-mail *
                </label>
                <input
                  type="text"
                  required
                  value={draft.subject}
                  onChange={(e) =>
                    setDraft((p) => (p ? { ...p, subject: e.target.value } : p))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm font-semibold"
                />
              </div>

              {draft.templateKey === 'bank_transfer' && (
                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3">
                  <div className="font-bold text-[#003314] flex items-center gap-1.5">
                    <Landmark className="w-4 h-4 text-[#059669]" />
                    <span>Coordonnées bancaires injectées dans l&apos;e-mail</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Titulaire du compte
                      </label>
                      <input
                        type="text"
                        value={draft.bankHolder || ''}
                        onChange={(e) =>
                          setDraft((p) => (p ? { ...p, bankHolder: e.target.value } : p))
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        Banque
                      </label>
                      <input
                        type="text"
                        value={draft.bankName || ''}
                        onChange={(e) =>
                          setDraft((p) => (p ? { ...p, bankName: e.target.value } : p))
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="block font-semibold text-slate-700 mb-1">
                        IBAN
                      </label>
                      <input
                        type="text"
                        value={draft.bankIban || ''}
                        onChange={(e) =>
                          setDraft((p) => (p ? { ...p, bankIban: e.target.value } : p))
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        BIC / SWIFT
                      </label>
                      <input
                        type="text"
                        value={draft.bankBic || ''}
                        onChange={(e) =>
                          setDraft((p) => (p ? { ...p, bankBic: e.target.value } : p))
                        }
                        className="w-full px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        N° de compte / Code banque
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="text"
                          value={draft.bankAccountNumber || ''}
                          onChange={(e) =>
                            setDraft((p) =>
                              p ? { ...p, bankAccountNumber: e.target.value } : p
                            )
                          }
                          placeholder="Compte"
                          className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                        />
                        <input
                          type="text"
                          value={draft.bankCode || ''}
                          onChange={(e) =>
                            setDraft((p) => (p ? { ...p, bankCode: e.target.value } : p))
                          }
                          placeholder="Code"
                          className="w-full px-2 py-1.5 bg-white border border-slate-300 rounded-lg font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="font-semibold text-slate-700">
                    Contenu HTML de l&apos;e-mail
                  </label>
                  <span className="text-[10px] text-slate-500">
                    Variables disponibles :
                  </span>
                </div>
                <div className="flex flex-wrap gap-1 mb-2">
                  {TEMPLATE_VARIABLES[draft.templateKey].map((tokenKey) => (
                    <button
                      key={tokenKey}
                      type="button"
                      onClick={() =>
                        setDraft((p) =>
                          p ? { ...p, bodyHtml: `${p.bodyHtml}\n${tokenKey}` } : p
                        )
                      }
                      className="px-1.5 py-0.5 rounded bg-slate-100 hover:bg-emerald-50 border border-slate-200 font-mono text-[10px] text-[#003314] cursor-pointer"
                    >
                      {tokenKey}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={10}
                  value={draft.bodyHtml}
                  onChange={(e) =>
                    setDraft((p) => (p ? { ...p, bodyHtml: e.target.value } : p))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg font-mono text-[11px] leading-relaxed"
                />
              </div>

              {draft.templateKey === 'order_ack' && (
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Texte légal — Droit de rétractation 30 jours &amp; Formulaire
                  </label>
                  <textarea
                    rows={5}
                    value={draft.legalNoticeText || ''}
                    onChange={(e) =>
                      setDraft((p) =>
                        p ? { ...p, legalNoticeText: e.target.value } : p
                      )
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs leading-relaxed"
                  />
                </div>
              )}

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Pied de page légal
                </label>
                <input
                  type="text"
                  value={draft.legalFooterHtml}
                  onChange={(e) =>
                    setDraft((p) =>
                      p ? { ...p, legalFooterHtml: e.target.value } : p
                    )
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs sm:text-sm font-bold cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                <span>
                  {saving ? 'Enregistrement…' : 'Enregistrer ce modèle'}
                </span>
              </button>
            </div>

            {/* Live Sandboxed Preview */}
            <div className="lg:col-span-6 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-[#1E293B]">
                <span className="flex items-center gap-1.5">
                  <Eye className="w-4 h-4 text-[#059669]" />
                  <span>Aperçu client en temps réel</span>
                </span>
                <span className="text-[11px] font-normal text-slate-500 truncate max-w-[260px]">
                  Objet : {draft.subject}
                </span>
              </div>
              <iframe
                srcDoc={previewHtml}
                sandbox=""
                title={`Aperçu ${draft.label}`}
                className="w-full h-[540px] rounded-xl border border-slate-200 bg-slate-50"
              />
            </div>
          </form>
        )}
      </div>

      {/* Newsletter Subscribers Table */}
      {subscribers.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-[#003314] flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#059669]" />
            <span>Inscrits Newsletter récents ({subscribers.length})</span>
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">E-mail</th>
                  <th className="py-2 pr-4">Statut</th>
                  <th className="py-2 pr-4">Source</th>
                  <th className="py-2">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {subscribers.slice(0, 20).map((sub) => (
                  <tr key={sub.id}>
                    <td className="py-2 pr-4 font-medium text-[#1E293B]">
                      {sub.email}
                    </td>
                    <td className="py-2 pr-4">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[10px] font-bold ${
                          sub.status === 'confirmed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {sub.status === 'confirmed' ? 'Confirmé' : 'En attente'}
                      </span>
                    </td>
                    <td className="py-2 pr-4 text-slate-600">{sub.source}</td>
                    <td className="py-2 text-slate-500 font-mono">
                      {new Date(sub.subscribedAt).toLocaleDateString('fr-FR')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
