import { useState } from 'react';
import {
  Landmark,
  Coins,
  CheckCircle2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import type { PaymentTransactionRecord } from '../../types/payments';

interface BankAndCryptoPanelProps {
  mode: 'bank_transfers' | 'crypto';
  transactions: PaymentTransactionRecord[];
  onConfirmBankTransfer: (txId: string, note: string) => Promise<void>;
  onConfirmCrypto: (
    txId: string,
    txHash: string,
    confirmations: number
  ) => Promise<void>;
}

export function BankAndCryptoPanel({
  mode,
  transactions,
  onConfirmBankTransfer,
  onConfirmCrypto,
}: BankAndCryptoPanelProps) {
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [txHashes, setTxHashes] = useState<Record<string, string>>({});
  const [confirmationsMap, setConfirmationsMap] = useState<Record<string, number>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  if (mode === 'bank_transfers') {
    const bankTxs = transactions.filter(
      (t) => t.methodCategory === 'bank_transfer' || Boolean(t.bankTransfer)
    );

    return (
      <div className="space-y-4">
        <div>
          <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
            <Landmark className="w-4 h-4 text-[#059669]" />
            <span>Virements Bancaires SEPA &amp; Internationaux</span>
          </h3>
          <p className="text-xs text-slate-500">
            Tout virement reste strictement « En attente » jusqu’à réception d’une référence justificative et validation manuelle comptable.
          </p>
        </div>

        {bankTxs.length === 0 ? (
          <div className="p-8 text-center bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
            Aucun virement bancaire initié pour le moment. Activez « Virement Bancaire » dans Configuration API pour le proposer au Checkout.
          </div>
        ) : (
          <div className="space-y-3">
            {bankTxs.map((tx) => (
              <div
                key={tx.id}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#1E293B]">
                        {tx.orderNumber}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          tx.status === 'confirmed'
                            ? 'text-[#059669]'
                            : 'text-amber-700'
                        }`}
                      >
                        {tx.status === 'confirmed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {tx.status === 'confirmed'
                          ? 'Virement confirmé'
                          : 'En attente de réception'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tx.customerName} ({tx.customerEmail}) ·{' '}
                      {new Date(tx.createdAt).toLocaleString('fr-FR')}
                    </p>
                  </div>
                  <span className="font-mono font-bold text-base text-[#1E293B] tabular-nums">
                    {tx.amountEur.toFixed(2)} €
                  </span>
                </div>

                {tx.bankTransfer && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
                    <div>
                      <span className="text-slate-500 block">Référence unique</span>
                      <span className="font-mono font-bold text-[#1E293B]">
                        {tx.bankTransfer.paymentReference}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">IBAN récepteur</span>
                      <span className="font-mono text-slate-800 break-all">
                        {tx.bankTransfer.ibanMaskedOrDisplay}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">BIC / Banque</span>
                      <span className="font-mono text-slate-800">
                        {tx.bankTransfer.bic} · {tx.bankTransfer.bankName}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">
                        Réf. / Justificatif client
                      </span>
                      <span className="font-mono text-slate-800">
                        {tx.bankTransfer.customerTransferRef || 'Non transmis'}
                      </span>
                      {tx.bankTransfer.customerProofNote && (
                        <p className="text-[11px] text-slate-600 mt-0.5">
                          {tx.bankTransfer.customerProofNote}
                        </p>
                      )}
                    </div>
                  </div>
                )}

                {tx.status !== 'confirmed' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={notes[tx.id] || ''}
                      onChange={(e) =>
                        setNotes((prev) => ({ ...prev, [tx.id]: e.target.value }))
                      }
                      placeholder="Référence relevé bancaire / note de rapprochement obligatoire..."
                      className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                    />
                    <button
                      type="button"
                      disabled={busyId === tx.id}
                      onClick={async () => {
                        setBusyId(tx.id);
                        try {
                          await onConfirmBankTransfer(tx.id, notes[tx.id] || '');
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-4 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      {busyId === tx.id
                        ? 'Validation...'
                        : 'Confirmer réception virement'}
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const cryptoTxs = transactions.filter(
    (t) => t.methodCategory === 'crypto' || Boolean(t.crypto)
  );

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-base font-bold text-[#1E293B] flex items-center gap-2">
          <Coins className="w-4 h-4 text-[#059669]" />
          <span>Paiements Cryptomonnaies (Réseaux distincts &amp; TxID)</span>
        </h3>
        <p className="text-xs text-slate-500">
          Chaque transaction affiche distinctement la cryptomonnaie, le réseau blockchain, l’adresse de réception, le TxID, les confirmations et l’expiration.
        </p>
      </div>

      {cryptoTxs.length === 0 ? (
        <div className="p-8 text-center bg-white border border-slate-200 rounded-xl text-xs text-slate-500">
          Aucune transaction crypto enregistrée. Configurez PayGate.to Crypto ou Crypto Direct dans Configuration API.
        </div>
      ) : (
        <div className="space-y-3">
          {cryptoTxs.map((tx) => {
            const c = tx.crypto;
            const currentHash = txHashes[tx.id] ?? c?.txHash ?? '';
            const currentConf =
              confirmationsMap[tx.id] ?? c?.requiredConfirmations ?? 12;

            return (
              <div
                key={tx.id}
                className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-sm text-[#1E293B]">
                        {tx.orderNumber}
                      </span>
                      {c && (
                        <span className="text-xs font-bold text-[#059669]">
                          {c.coin} · Réseau {c.network}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-semibold ${
                          tx.status === 'confirmed'
                            ? 'text-[#059669]'
                            : tx.status === 'expired' || tx.status === 'failed'
                            ? 'text-red-700'
                            : 'text-amber-700'
                        }`}
                      >
                        {tx.status === 'confirmed' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : tx.status === 'expired' || tx.status === 'failed' ? (
                          <AlertCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {tx.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {tx.customerName} ({tx.customerEmail}) · {tx.providerName}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="font-mono font-bold text-base text-[#1E293B] tabular-nums block">
                      {c ? `${c.amountCrypto} ${c.coin}` : `${tx.amountEur.toFixed(2)} €`}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      ≈ {tx.amountEur.toFixed(2)} € ({tx.currency})
                    </span>
                  </div>
                </div>

                {c && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs">
                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block">
                        Adresse de réception ({c.network})
                      </span>
                      <span className="font-mono text-slate-800 break-all">
                        {c.receivingAddress}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Confirmations</span>
                      <span className="font-mono font-semibold text-[#1E293B]">
                        {c.confirmations} / {c.requiredConfirmations}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Expiration</span>
                      <span className="font-mono text-slate-800">
                        {new Date(c.expiresAt).toLocaleString('fr-FR')}
                      </span>
                    </div>
                    {c.txHash && (
                      <div className="sm:col-span-4">
                        <span className="text-slate-500 block">TxID blockchain</span>
                        <span className="font-mono text-[#059669] break-all">
                          {c.txHash}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {tx.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row gap-2 pt-1">
                    <input
                      type="text"
                      value={currentHash}
                      onChange={(e) =>
                        setTxHashes((prev) => ({
                          ...prev,
                          [tx.id]: e.target.value,
                        }))
                      }
                      placeholder="TxID / Hash de transaction blockchain vérifié..."
                      className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                    />
                    <input
                      type="number"
                      min={1}
                      value={currentConf}
                      onChange={(e) =>
                        setConfirmationsMap((prev) => ({
                          ...prev,
                          [tx.id]: Number(e.target.value),
                        }))
                      }
                      className="w-24 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg bg-white"
                      title="Confirmations"
                    />
                    <button
                      type="button"
                      disabled={busyId === tx.id}
                      onClick={async () => {
                        setBusyId(tx.id);
                        try {
                          await onConfirmCrypto(tx.id, currentHash, currentConf);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="px-4 py-2 bg-[#059669] hover:bg-[#047857] disabled:opacity-60 text-white text-xs font-bold rounded-lg whitespace-nowrap cursor-pointer"
                    >
                      {busyId === tx.id
                        ? 'Confirmation...'
                        : 'Confirmer paiement crypto'}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
