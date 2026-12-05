import { useState, useEffect, useRef } from 'react';
import {
  Mail,
  Send,
  Clock,
  CheckCircle2,
  Play,
  RefreshCw,
  Tag,
  Truck,
} from 'lucide-react';
import type { CommunicationJobRecord } from '../../types/store';
import {
  getLocalCommunicationJobs,
  safeParseJson,
  triggerLocalCommunicationJobs,
} from '../../services/localAdminFallback';

interface CommunicationsWorkflowPanelProps {
  token: string;
  onNotify: (msg: string) => void;
  onError: (msg: string) => void;
}

const TYPE_META: Record<
  CommunicationJobRecord['type'],
  { code: string; label: string; colorClass: string }
> = {
  T1_ORDER_CONFIRMATION: {
    code: 'T1',
    label: 'Confirmation immédiate',
    colorClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  T2_DISPATCH_TRACKING: {
    code: 'T2',
    label: 'Expédition & Colis volumineux',
    colorClass: 'bg-blue-50 text-blue-800 border-blue-200',
  },
  T3_SAFETY_J7: {
    code: 'T3 (J+7)',
    label: 'Suivi sécurité & réglages',
    colorClass: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  T4_REVIEW_PROMO_J21: {
    code: 'T4 (J+21)',
    label: 'Avis + Code Promo -15 %',
    colorClass: 'bg-purple-50 text-purple-800 border-purple-200',
  },
};

export function CommunicationsWorkflowPanel({
  token,
  onNotify,
  onError,
}: CommunicationsWorkflowPanelProps) {
  const [jobs, setJobs] = useState<CommunicationJobRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>('ALL');
  const [previewJobId, setPreviewJobId] = useState<string | null>(null);
  const [isTriggering, setIsTriggering] = useState(false);
  const isLocalOnly = !token || token === 'local-admin-session';

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const loadJobs = async () => {
    setIsLoading(true);
    if (isLocalOnly) {
      setJobs(getLocalCommunicationJobs());
      setIsLoading(false);
      return;
    }
    try {
      const res = await fetch('/api/admin/communications/logs', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const parsed = await safeParseJson<{ jobs?: CommunicationJobRecord[]; error?: string }>(res);
      if (parsed.apiUnavailable) {
        setJobs(getLocalCommunicationJobs());
        return;
      }
      if (!parsed.ok || !parsed.data) {
        onErrorRef.current(parsed.error || 'Permission requise pour consulter les workflows emails.');
        return;
      }
      setJobs(parsed.data.jobs || []);
    } catch {
      setJobs(getLocalCommunicationJobs());
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadJobs();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const handleTrigger = async (payload: { jobId?: string }) => {
    setIsTriggering(true);
    const applyLocalTrigger = () => {
      const resLocal = triggerLocalCommunicationJobs(payload.jobId);
      setJobs(resLocal.jobs);
      onNotify(
        payload.jobId
          ? 'Email envoyé et journal mis à jour (Mode Local).'
          : `${resLocal.processed} relance(s) T3/T4 exécutée(s).`
      );
    };

    if (isLocalOnly) {
      applyLocalTrigger();
      setIsTriggering(false);
      return;
    }
    try {
      const res = await fetch('/api/admin/communications/trigger', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const parsed = await safeParseJson<{
        jobs?: CommunicationJobRecord[];
        processed?: number;
        error?: string;
      }>(res);
      if (parsed.apiUnavailable) {
        applyLocalTrigger();
        return;
      }
      if (!parsed.ok || !parsed.data?.jobs) {
        onError(parsed.error || 'Déclenchement impossible.');
        return;
      }
      setJobs(parsed.data.jobs);
      onNotify(
        payload.jobId
          ? 'Email envoyé et journal mis à jour.'
          : `${parsed.data.processed ?? 0} relance(s) T3/T4 arrivée(s) à échéance exécutée(s).`
      );
    } catch {
      applyLocalTrigger();
    } finally {
      setIsTriggering(false);
    }
  };

  const filtered =
    filterType === 'ALL' ? jobs : jobs.filter((j) => j.type === filterType);

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-[#1E293B] flex items-center gap-2">
            <Mail className="w-5 h-5 text-[#059669]" />
            <span>
              Workflow Automatisé Communications Clients (T1, T2, T3, T4)
            </span>
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            T1 Confirmation immédiate · T2 Expédition + mention colis volumineux ·
            T3 Suivi sécurité J+7 · T4 Avis client &amp; code promo -15 %
            accessoires J+21.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadJobs()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Actualiser</span>
          </button>
          <button
            type="button"
            disabled={isTriggering}
            onClick={() => void handleTrigger({})}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#059669] hover:bg-[#047857] text-white text-xs font-bold cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Exécuter T3/T4 dus</span>
          </button>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setFilterType('ALL')}
          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
            filterType === 'ALL'
              ? 'bg-[#1E293B] text-white'
              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
          }`}
        >
          Tous ({jobs.length})
        </button>
        {Object.entries(TYPE_META).map(([key, meta]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilterType(key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              filterType === key
                ? 'bg-[#1E293B] text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            {meta.code} · {meta.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="text-xs text-slate-500 py-6">
          Chargement des événements T1–T4...
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-xs text-slate-500 bg-slate-50 border border-slate-200 rounded-lg p-5">
          Aucune communication enregistrée pour ce filtre. Les emails T1, T3 et
          T4 sont générés automatiquement dès qu’une commande est passée, et T2
          lorsque son statut passe à « Expédiée ».
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((job) => {
            const meta = TYPE_META[job.type];
            const isOpen = previewJobId === job.id;
            return (
              <div
                key={job.id}
                className="border border-slate-200 rounded-xl p-4 bg-slate-50/50 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded border text-[11px] font-bold ${meta.colorClass}`}
                      >
                        {meta.code} · {meta.label}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold ${
                          job.status === 'sent'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {job.status === 'sent' ? (
                          <CheckCircle2 className="w-3 h-3" />
                        ) : (
                          <Clock className="w-3 h-3" />
                        )}
                        <span>
                          {job.status === 'sent' ? 'Envoyé' : 'Programmé'}
                        </span>
                      </span>
                      <span className="font-mono text-xs font-bold text-[#1E293B]">
                        #{job.orderNumber}
                      </span>
                    </div>

                    <div className="text-xs font-semibold text-[#1E293B]">
                      {job.subject}
                    </div>
                    <div className="text-[11px] text-slate-600 flex flex-wrap items-center gap-3">
                      <span>
                        {job.customerName} ({job.customerEmail})
                      </span>
                      <span className="font-mono">
                        {job.sentAt
                          ? `Envoyé : ${job.sentAt.slice(0, 16)}`
                          : `Prévu : ${job.scheduledFor.slice(0, 10)}`}
                      </span>
                      {job.promoCode && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 font-mono font-bold">
                          <Tag className="w-3 h-3" />
                          {job.promoCode}
                        </span>
                      )}
                      {job.trackingUrl && (
                        <span className="inline-flex items-center gap-1 text-blue-700 font-mono">
                          <Truck className="w-3 h-3" />
                          {job.trackingUrl}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewJobId(isOpen ? null : job.id)
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
                    >
                      {isOpen ? 'Fermer aperçu' : 'Aperçu Email'}
                    </button>
                    {job.status === 'scheduled' && (
                      <button
                        type="button"
                        disabled={isTriggering}
                        onClick={() => void handleTrigger({ jobId: job.id })}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Send className="w-3 h-3" />
                        <span>Envoyer maintenant</span>
                      </button>
                    )}
                  </div>
                </div>

                {isOpen && (
                  <iframe
                    title={`Aperçu email ${job.id}`}
                    sandbox=""
                    srcDoc={job.htmlBody}
                    className="w-full h-72 rounded-lg border border-slate-300 bg-white"
                  />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
