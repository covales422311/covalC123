import { useMemo, useState } from 'react';
import {
  Search,
  FileSpreadsheet,
  Eye,
  RotateCcw,
  RefreshCw,
  X,
  CheckCircle2,
  Clock,
  AlertCircle,
  Ban,
} from 'lucide-react';
import type {
  PaymentEventRecord,
  PaymentRefundRecord,
  PaymentTransactionRecord,
  PaymentTransactionStatus,
} from '../../types/payments';
import { exportTransactionsToCsv } from '../../services/paymentHubService';

interface TransactionsLedgerPanelProps {
  mode: 'transactions' | 'orders' | 'refunds';
  transactions: PaymentTransactionRecord[];
  events: PaymentEventRecord[];
  refunds: PaymentRefundRecord[];
  onVerifyTransaction: (txId: string) => Promise<void>;
  onRefundTransaction: (
    txId: string,
    amountEur: number,
    reason: string
  ) => Promise<void>;
}

const STATUS_LABELS: Record<PaymentTransactionStatus, string> = {
  pending: 'En attente',
  initiated: 'Initialisé',
  confirmed: 'Confirmé',
  failed: 'Échoué',
  cancelled: 'Annulé',
  expired: 'Expiré',
  refund_requested: 'Remboursement demandé',
  refund_processing: 'Remboursement en cours',
  refunded: 'Remboursé',
  partially_refunded: 'Partiellement remboursé',
  disputed: 'Litige',
};

function renderStatusText(status: PaymentTransactionStatus) {
  const isOk = status === 'confirmed';
  const isWarn =
    status === 'pending' ||
    status === 'initiated' ||
    status === 'refund_requested' ||
    status === 'refund_processing' ||
    status === 'partially_refunded';
  const isErr =
    status === 'failed' ||
    status === 'expired' ||
    status === 'disputed' ||
    status === 'cancelled';

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
        isOk
          ? 'text-[#059669]'
          : isWarn
          ? 'text-amber-700'
          : isErr
          ? 'text-red-700'
          : 'text-slate-700'
      }`}
    >
      {isOk ? (
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
      ) : isWarn ? (
        <Clock className="w-3.5 h-3.5 shrink-0" />
      ) : status === 'cancelled' ? (
        <Ban className="w-3.5 h-3.5 shrink-0" />
      ) : (
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      )}
      <span>{STATUS_LABELS[status]}</span>
    </span>
  );
}

export function TransactionsLedgerPanel({
  mode,
  transactions,
  events,
  refunds,
  onVerifyTransaction,
  onRefundTransaction,
}: TransactionsLedgerPanelProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [providerFilter, setProviderFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'date_desc' | 'amount_desc' | 'amount_asc'>(
    'date_desc'
  );
  const [page, setPage] = useState(1);
  const pageSize = 10;

  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);
  const [refundAmount, setRefundAmount] = useState('');
  const [refundReason, setRefundReason] = useState('Remboursement client');
  const [busyAction, setBusyAction] = useState(false);

  const uniqueProviders = useMemo(
    () =>
      Array.from(
        new Set(transactions.map((t) => `${t.providerId}|${t.providerName}`))
      ).map((entry) => {
        const [id, name] = entry.split('|');
        return { id, name };
      }),
    [transactions]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = transactions.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (providerFilter !== 'all' && t.providerId !== providerFilter) return false;
      if (q) {
        const hay = `${t.id} ${t.orderNumber} ${t.providerTransactionId} ${t.customerName} ${t.customerEmail} ${t.methodLabel}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'amount_desc') {
      return [...list].sort((a, b) => b.amountEur - a.amountEur);
    }
    if (sortBy === 'amount_asc') {
      return [...list].sort((a, b) => a.amountEur - b.amountEur);
    }
    return [...list].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }, [transactions, search, statusFilter, providerFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  const selectedTx = selectedTxId
    ? transactions.find((t) => t.id === selectedTxId) || null
    : null;
  const selectedEvents = selectedTx
    ? events.filter((e) => e.transactionId === selectedTx.id)
    : [];

  if (mode === 'refunds') {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-[#1E293B]">
              Remboursements enregistrés &amp; exécutés
            </h3>
            <p className="text-xs text-slate-500">
              Suivi des remboursements partiels ou complets via API ou validation administrateur.
            </p>
          </div>
        </div>

        <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Date</th>
                <th className="px-4 py-3 font-semibold">Commande</th>
                <th className="px-4 py-3 font-semibold">Passerelle</th>
                <th className="px-4 py-3 font-semibold">Montant</th>
                <th className="px-4 py-3 font-semibold">Motif</th>
                <th className="px-4 py-3 font-semibold">Statut</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {refunds.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                    Aucun remboursement enregistré. Ouvrez le détail d’une transaction confirmée pour initier un remboursement.
                  </td>
                </tr>
              ) : (
                refunds.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {new Date(r.createdAt).toLocaleString('fr-FR')}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-[#1E293B]">
                      {r.orderNumber}
                    </td>
                    <td className="px-4 py-3 uppercase font-semibold text-slate-700">
                      {r.providerId}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-red-700 tabular-nums">
                      -{r.amountEur.toFixed(2)} €
                    </td>
                    <td className="px-4 py-3 text-slate-700">{r.reason}</td>
                    <td className="px-4 py-3 font-semibold text-[#059669]">
                      {r.status}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-bold text-[#1E293B]">
            {mode === 'orders'
              ? 'Commandes & Statuts de paiement associés'
              : 'Journal centralisé des transactions'}
          </h3>
          <p className="text-xs text-slate-500">
            {filtered.length} transaction(s) correspondant aux filtres.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportTransactionsToCsv(filtered)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#1E293B] cursor-pointer"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
          <span>Exporter CSV</span>
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Rechercher commande, ID, email..."
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Tous les statuts</option>
          {(Object.keys(STATUS_LABELS) as PaymentTransactionStatus[]).map((st) => (
            <option key={st} value={st}>
              {STATUS_LABELS[st]}
            </option>
          ))}
        </select>

        <select
          value={providerFilter}
          onChange={(e) => {
            setProviderFilter(e.target.value);
            setPage(1);
          }}
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Toutes les passerelles</option>
          {uniqueProviders.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) =>
            setSortBy(
              e.target.value as 'date_desc' | 'amount_desc' | 'amount_asc'
            )
          }
          className="px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="date_desc">Plus récentes d’abord</option>
          <option value="amount_desc">Montant décroissant</option>
          <option value="amount_asc">Montant croissant</option>
        </select>
      </div>

      {/* Table */}
      <div className="border border-slate-200 rounded-xl overflow-x-auto bg-white">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
            <tr>
              <th className="px-4 py-3 font-semibold">Commande</th>
              <th className="px-4 py-3 font-semibold">Client</th>
              <th className="px-4 py-3 font-semibold">Passerelle / Méthode</th>
              <th className="px-4 py-3 font-semibold">Montant</th>
              <th className="px-4 py-3 font-semibold">Statut</th>
              <th className="px-4 py-3 font-semibold">Date</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {paginated.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                  Aucune transaction trouvée.
                </td>
              </tr>
            ) : (
              paginated.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <p className="font-mono font-bold text-[#1E293B]">
                      {tx.orderNumber}
                    </p>
                    <p className="text-[11px] font-mono text-slate-400 truncate max-w-[140px]">
                      {tx.providerTransactionId}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#1E293B]">
                      {tx.customerName}
                    </p>
                    <p className="text-[11px] text-slate-500">{tx.customerEmail}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="font-semibold text-[#1E293B]">
                      {tx.providerName}
                    </p>
                    <p className="text-[11px] text-slate-500">{tx.methodLabel}</p>
                  </td>
                  <td className="px-4 py-3 font-mono font-bold text-[#1E293B] tabular-nums">
                    {tx.amountEur.toFixed(2)} €
                    {tx.refundedAmountEur > 0 && (
                      <span className="block text-[10px] text-red-700">
                        -{tx.refundedAmountEur.toFixed(2)} € remb.
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">{renderStatusText(tx.status)}</td>
                  <td className="px-4 py-3 font-mono text-slate-600 whitespace-nowrap">
                    {new Date(tx.createdAt).toLocaleDateString('fr-FR')}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTxId(tx.id);
                        setRefundAmount(
                          String((tx.amountEur - tx.refundedAmountEur).toFixed(2))
                        );
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 text-[11px] font-semibold text-[#1E293B] cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Détail
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span>
            Page {page} / {totalPages}
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
            >
              Précédent
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1 rounded border border-slate-300 bg-white disabled:opacity-40 cursor-pointer"
            >
              Suivant
            </button>
          </div>
        </div>
      )}

      {/* Detail & Refund Modal */}
      {selectedTx && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          onClick={() => setSelectedTxId(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-5 sm:p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-200 pb-3">
              <div>
                <h4 className="text-base font-bold text-[#1E293B]">
                  Transaction {selectedTx.orderNumber}
                </h4>
                <p className="text-xs font-mono text-slate-500">
                  {selectedTx.id} · {selectedTx.providerTransactionId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTxId(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs">
              <div>
                <span className="text-slate-500 block">Statut</span>
                <div className="mt-0.5">{renderStatusText(selectedTx.status)}</div>
              </div>
              <div>
                <span className="text-slate-500 block">Montant brut</span>
                <span className="font-mono font-bold text-[#1E293B] tabular-nums">
                  {selectedTx.amountEur.toFixed(2)} €
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Frais / Net</span>
                <span className="font-mono font-semibold text-slate-800 tabular-nums">
                  {(selectedTx.actualFeeEur ?? selectedTx.estimatedFeeEur).toFixed(2)} € /{' '}
                  {selectedTx.netAmountEur.toFixed(2)} €
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Passerelle</span>
                <span className="font-semibold text-[#1E293B]">
                  {selectedTx.providerName} ({selectedTx.environment})
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Vérifié serveur</span>
                <span className="font-semibold text-[#1E293B]">
                  {selectedTx.verifiedServerSide ? 'Oui' : 'En attente'}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block">Idempotence</span>
                <span className="font-mono text-[10px] text-slate-600 break-all">
                  {selectedTx.idempotencyKey}
                </span>
              </div>
            </div>

            {selectedTx.lastError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                <strong>Dernière erreur :</strong> {selectedTx.lastError}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busyAction}
                onClick={async () => {
                  setBusyAction(true);
                  try {
                    await onVerifyTransaction(selectedTx.id);
                  } finally {
                    setBusyAction(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-[#1E293B] cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Re-vérifier côté serveur</span>
              </button>
            </div>

            {/* Refund Section */}
            {['confirmed', 'partially_refunded'].includes(selectedTx.status) && (
              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <h5 className="text-xs font-bold text-[#1E293B] flex items-center gap-1.5">
                  <RotateCcw className="w-3.5 h-3.5 text-amber-700" />
                  <span>Émettre un remboursement</span>
                </h5>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    max={selectedTx.amountEur - selectedTx.refundedAmountEur}
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    placeholder="Montant EUR"
                    className="px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                  />
                  <input
                    type="text"
                    value={refundReason}
                    onChange={(e) => setRefundReason(e.target.value)}
                    placeholder="Motif"
                    className="sm:col-span-2 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  />
                </div>
                <button
                  type="button"
                  disabled={busyAction}
                  onClick={async () => {
                    setBusyAction(true);
                    try {
                      await onRefundTransaction(
                        selectedTx.id,
                        Number(refundAmount),
                        refundReason
                      );
                    } finally {
                      setBusyAction(false);
                    }
                  }}
                  className="px-4 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                >
                  Confirmer le remboursement
                </button>
              </div>
            )}

            {/* Events Timeline */}
            <div className="space-y-2">
              <h5 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Historique des événements ({selectedEvents.length})
              </h5>
              {selectedEvents.length === 0 ? (
                <p className="text-xs text-slate-500">
                  Aucun événement enregistré.
                </p>
              ) : (
                <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                  {selectedEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="p-2.5 rounded-lg border border-slate-200 text-xs flex items-start justify-between gap-2"
                    >
                      <div>
                        <p className="font-semibold text-[#1E293B]">
                          {ev.eventType}{' '}
                          <span className="font-normal text-slate-500">
                            ({ev.source})
                          </span>
                        </p>
                        <p className="text-slate-600 mt-0.5">{ev.message}</p>
                      </div>
                      <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                        {new Date(ev.createdAt).toLocaleTimeString('fr-FR')}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
