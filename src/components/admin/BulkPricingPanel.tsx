import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import type { Product } from '../../types/store';
import { emitStoreRefresh } from '../../services/storeRepository';

interface PreviewRow {
  productId: string;
  sku: string;
  nameFr: string;
  currentPriceEur: number;
  newPriceEur: number;
  deltaEur: number;
  deltaPercent: number;
}

interface PreviewSummary {
  totalCount: number;
  increasedCount: number;
  decreasedCount: number;
  unchangedCount: number;
}

interface LatestRevisionMeta {
  id: string;
  appliedAt: string;
  appliedBy: string;
  variationPercent: number;
  productCount: number;
}

interface BulkPricingPanelProps {
  token: string | null;
  canEditCatalog: boolean;
  onProductsUpdated: (nextProducts: Product[]) => void;
}

function parseClientVariation(raw: string): { ok: true; value: number } | { ok: false; error: string } {
  const cleaned = raw.trim().replace(/%/g, '').replace(/\s+/g, '').replace(',', '.');
  if (!cleaned || !/^[+-]?\d+(\.\d+)?$/.test(cleaned)) {
    return {
      ok: false,
      error: 'Format invalide. Saisissez une variation comme 10, -10, 10% ou -10%.',
    };
  }
  const num = Number(cleaned);
  if (!Number.isFinite(num)) {
    return { ok: false, error: 'Nombre invalide.' };
  }
  if (num < -90 || num > 200) {
    return {
      ok: false,
      error: 'La variation doit être comprise entre -90% et +200%.',
    };
  }
  return { ok: true, value: Math.round(num * 100) / 100 };
}

function formatEurInteger(value: number): string {
  return `${Math.round(value).toLocaleString('fr-FR')} €`;
}

export function BulkPricingPanel({
  token,
  canEditCatalog,
  onProductsUpdated,
}: BulkPricingPanelProps) {
  const [variationInput, setVariationInput] = useState('');
  const [previewRows, setPreviewRows] = useState<PreviewRow[] | null>(null);
  const [previewSummary, setPreviewSummary] = useState<PreviewSummary | null>(null);
  const [previewVariation, setPreviewVariation] = useState<number | null>(null);
  const [confirmingApply, setConfirmingApply] = useState(false);
  const [hasRollback, setHasRollback] = useState(false);
  const [latestRevision, setLatestRevision] = useState<LatestRevisionMeta | null>(null);
  const [busy, setBusy] = useState<'preview' | 'apply' | 'rollback' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const hasServerSession = Boolean(token && token !== 'local-admin-session');

  useEffect(() => {
    if (!hasServerSession || !canEditCatalog) return;
    let active = true;
    fetch('/api/admin/pricing/bulk-adjust/history', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setHasRollback(Boolean(data.hasRollback));
        setLatestRevision(data.latest || null);
      })
      .catch(() => {
        // Ignore non-fatal status check failure
      });
    return () => {
      active = false;
    };
  }, [token, hasServerSession, canEditCatalog]);

  if (!canEditCatalog) return null;

  const handlePreview = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setConfirmingApply(false);

    if (!hasServerSession) {
      setErrorMsg('Session serveur administrateur requise.');
      return;
    }

    const parsed = parseClientVariation(variationInput);
    if (!parsed.ok) {
      setErrorMsg(parsed.error);
      return;
    }

    setBusy('preview');
    try {
      const res = await fetch('/api/admin/pricing/bulk-adjust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ variation: variationInput.trim(), mode: 'preview' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Impossible de prévisualiser la révision tarifaire.');
        return;
      }
      setPreviewRows(Array.isArray(data.items) ? data.items : []);
      setPreviewSummary(data.summary || null);
      setPreviewVariation(
        typeof data.variationPercent === 'number' ? data.variationPercent : parsed.value
      );
    } catch {
      setErrorMsg('Erreur réseau lors de la prévisualisation.');
    } finally {
      setBusy(null);
    }
  };

  const handleApply = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!hasServerSession) {
      setErrorMsg('Session serveur administrateur requise.');
      return;
    }

    const targetInput =
      previewVariation !== null ? String(previewVariation) : variationInput.trim();
    const parsed = parseClientVariation(targetInput);
    if (!parsed.ok) {
      setErrorMsg(parsed.error);
      return;
    }

    setBusy('apply');
    try {
      const res = await fetch('/api/admin/pricing/bulk-adjust', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ variation: targetInput, mode: 'apply' }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Impossible d’appliquer les nouveaux prix fixes.');
        return;
      }
      if (Array.isArray(data.products)) {
        onProductsUpdated(data.products);
        emitStoreRefresh('bulk_pricing', data.products);
      }
      setHasRollback(Boolean(data.hasRollback));
      setLatestRevision(data.latest || null);
      setPreviewRows(null);
      setPreviewSummary(null);
      setPreviewVariation(null);
      setConfirmingApply(false);
      setVariationInput('');
      setSuccessMsg(
        `Révision de ${parsed.value > 0 ? `+${parsed.value}` : parsed.value}% appliquée à ${
          data.updatedCount ?? 0
        } produits. Les nouveaux prix fixes TTC sont actifs sur la boutique, le panier, JSON-LD et Google Merchant Center.`
      );
    } catch {
      setErrorMsg('Erreur réseau lors de l’application des prix fixes.');
    } finally {
      setBusy(null);
    }
  };

  const handleRollback = async () => {
    setErrorMsg(null);
    setSuccessMsg(null);
    setConfirmingApply(false);

    if (!hasServerSession) {
      setErrorMsg('Session serveur administrateur requise.');
      return;
    }

    setBusy('rollback');
    try {
      const res = await fetch('/api/admin/pricing/bulk-adjust/rollback', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data?.error || 'Impossible d’annuler la dernière révision.');
        return;
      }
      if (Array.isArray(data.products)) {
        onProductsUpdated(data.products);
        emitStoreRefresh('bulk_pricing', data.products);
      }
      setHasRollback(Boolean(data.hasRollback));
      setLatestRevision(data.latest || null);
      setPreviewRows(null);
      setPreviewSummary(null);
      setPreviewVariation(null);
      setSuccessMsg(
        `Dernière révision annulée (${data.restoredCount ?? 0} prix fixes restaurés). Les commandes passées restent inchangées.`
      );
    } catch {
      setErrorMsg('Erreur réseau lors de la restauration.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="border border-slate-200 rounded-xl bg-slate-50/70 p-4 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <SlidersHorizontal className="w-4 h-4 text-[#2563EB]" />
            <span>Révision globale des prix fixes</span>
          </div>
          <p className="text-xs text-slate-600">
            Ajuste tous les prix fixes TTC à l’euro entier selon le coût d’approvisionnement marché (entre -90% et +200%). Aucun badge promo, aucun prix barré et aucun <code>sale_price</code> Merchant Center n’est créé.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            type="text"
            inputMode="decimal"
            value={variationInput}
            onChange={(e) => {
              setVariationInput(e.target.value);
              setErrorMsg(null);
              setConfirmingApply(false);
            }}
            placeholder="ex. 10, -10, 5%"
            aria-label="Variation globale des prix fixes en pourcentage"
            className="w-36 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
          />
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handlePreview()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0F172A] text-white hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{busy === 'preview' ? 'Calcul…' : 'Prévisualiser'}</span>
          </button>
          <button
            type="button"
            disabled={busy !== null || !hasRollback}
            onClick={() => void handleRollback()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              {busy === 'rollback'
                ? 'Restauration…'
                : 'Annuler la dernière révision'}
            </span>
          </button>
        </div>
      </div>

      {latestRevision && (
        <p className="text-[11px] text-slate-500 font-mono">
          Dernière révision enregistrée :{' '}
          {latestRevision.variationPercent > 0
            ? `+${latestRevision.variationPercent}%`
            : `${latestRevision.variationPercent}%`}{' '}
          · {latestRevision.productCount} produits ·{' '}
          {new Date(latestRevision.appliedAt).toLocaleString('fr-FR')} ({latestRevision.appliedBy})
        </p>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {previewRows && previewSummary && previewVariation !== null && (
        <div className="space-y-3 border-t border-slate-200 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#0F172A]">
              Aperçu ({previewVariation > 0 ? `+${previewVariation}%` : `${previewVariation}%`}) ·{' '}
              {previewSummary.totalCount} produits ({previewSummary.increasedCount} hausses,{' '}
              {previewSummary.decreasedCount} baisses, {previewSummary.unchangedCount} inchangés)
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {!confirmingApply ? (
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => setConfirmingApply(true)}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-[#2563EB] text-white hover:bg-blue-700 cursor-pointer"
                >
                  Appliquer comme nouveaux prix fixes
                </button>
              ) : (
                <>
                  <span className="text-[11px] text-amber-700 font-medium">
                    Confirmer la mise à jour officielle ?
                  </span>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => void handleApply()}
                    className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#10B981] text-white hover:bg-emerald-600 disabled:opacity-50 cursor-pointer"
                  >
                    {busy === 'apply' ? 'Application…' : 'Confirmer et appliquer'}
                  </button>
                  <button
                    type="button"
                    disabled={busy !== null}
                    onClick={() => setConfirmingApply(false)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 bg-white text-slate-600 hover:bg-slate-100 cursor-pointer"
                  >
                    Fermer
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="max-h-64 overflow-y-auto border border-slate-200 rounded-lg bg-white">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  <th className="py-2 px-3 font-semibold">Produit &amp; SKU</th>
                  <th className="py-2 px-3 font-semibold text-right">Prix fixe actuel TTC</th>
                  <th className="py-2 px-3 font-semibold text-right">Écart (€ / %)</th>
                  <th className="py-2 px-3 font-semibold text-right">Nouveau prix fixe TTC</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {previewRows.map((row) => (
                  <tr key={row.productId}>
                    <td className="py-1.5 px-3">
                      <div className="font-medium text-[#0F172A] truncate max-w-[300px]">
                        {row.nameFr}
                      </div>
                      <div className="font-mono text-[10px] text-slate-500">{row.sku}</div>
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatEurInteger(row.currentPriceEur)}
                    </td>
                    <td
                      className={`py-1.5 px-3 text-right font-mono tabular-nums font-medium ${
                        row.deltaEur > 0
                          ? 'text-[#2563EB]'
                          : row.deltaEur < 0
                          ? 'text-[#10B981]'
                          : 'text-slate-400'
                      }`}
                    >
                      {row.deltaEur > 0 ? `+${row.deltaEur} €` : `${row.deltaEur} €`} (
                      {row.deltaPercent > 0 ? `+${row.deltaPercent}%` : `${row.deltaPercent}%`})
                    </td>
                    <td className="py-1.5 px-3 text-right font-mono tabular-nums font-bold text-[#0F172A]">
                      {formatEurInteger(row.newPriceEur)}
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
