import { useEffect, useState } from 'react';
import { CheckCircle2, Cpu, Loader2, Save } from 'lucide-react';

export type ClientAiProviderId = 'openrouter' | 'groq' | 'gemini' | 'fallback';

interface ProviderStatusItem {
  id: ClientAiProviderId;
  label: string;
  configured: boolean;
  model: string;
  freeTierNote: string;
}

interface AiConfigPayload {
  preferredProvider: ClientAiProviderId;
  models: {
    openrouter: string;
    groq: string;
    gemini: string;
  };
  providers: ProviderStatusItem[];
  updatedAt: string;
}

interface AiProviderSelectorProps {
  adminToken: string;
  onNotify?: (msg: string) => void;
  onError?: (msg: string) => void;
}

export function AiProviderSelector({
  adminToken,
  onNotify,
  onError,
}: AiProviderSelectorProps) {
  const [config, setConfig] = useState<AiConfigPayload | null>(null);
  const [preferredProvider, setPreferredProvider] =
    useState<ClientAiProviderId>('fallback');
  const [openrouterModel, setOpenrouterModel] = useState('');
  const [groqModel, setGroqModel] = useState('');
  const [geminiModel, setGeminiModel] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  const canSyncServer = Boolean(adminToken && adminToken !== 'local-admin-session');

  useEffect(() => {
    if (!canSyncServer) return;
    let active = true;
    setIsLoading(true);
    fetch('/api/admin/ai/config', {
      headers: { Authorization: `Bearer ${adminToken}` },
      cache: 'no-store',
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AiConfigPayload | null) => {
        if (!active || !data) return;
        setConfig(data);
        setPreferredProvider(data.preferredProvider);
        setOpenrouterModel(data.models.openrouter);
        setGroqModel(data.models.groq);
        setGeminiModel(data.models.gemini);
      })
      .catch(() => {
        // Ignore non-fatal status check
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [adminToken, canSyncServer]);

  const handleSave = async () => {
    if (!canSyncServer) {
      onError?.('Session serveur administrateur requise.');
      return;
    }
    setIsSaving(true);
    setSavedFlag(false);
    try {
      const res = await fetch('/api/admin/ai/config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          preferredProvider,
          openrouterModel: openrouterModel.trim(),
          groqModel: groqModel.trim(),
          geminiModel: geminiModel.trim(),
        }),
      });
      const data = (await res.json()) as AiConfigPayload & { error?: string };
      if (!res.ok) {
        onError?.(data.error || 'Impossible d’enregistrer le moteur IA.');
        return;
      }
      setConfig(data);
      setPreferredProvider(data.preferredProvider);
      setOpenrouterModel(data.models.openrouter);
      setGroqModel(data.models.groq);
      setGeminiModel(data.models.gemini);
      setSavedFlag(true);
      onNotify?.(
        `Routeur IA mis à jour : priorité « ${data.preferredProvider} » avec cascade de repli automatique.`
      );
    } catch {
      onError?.('Erreur réseau lors de la sauvegarde du moteur IA.');
    } finally {
      setIsSaving(false);
    }
  };

  if (!canSyncServer) return null;

  return (
    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-slate-900 font-semibold text-sm">
          <Cpu className="w-4 h-4 text-emerald-700" />
          <span>Moteur IA serveur (offres gratuites &amp; repli automatique)</span>
        </div>
        {isLoading && <Loader2 className="w-4 h-4 animate-spin text-slate-400" />}
        {savedFlag && (
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="w-3.5 h-3.5" />
            Enregistré
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2">
        {(config?.providers || [
          {
            id: 'openrouter' as ClientAiProviderId,
            label: 'OpenRouter (:free)',
            configured: false,
            model: openrouterModel || 'meta-llama/llama-3.3-70b-instruct:free',
            freeTierNote: 'OPENROUTER_API_KEY',
          },
          {
            id: 'groq' as ClientAiProviderId,
            label: 'Groq (rapide)',
            configured: false,
            model: groqModel || 'llama-3.3-70b-versatile',
            freeTierNote: 'GROQ_API_KEY',
          },
          {
            id: 'gemini' as ClientAiProviderId,
            label: 'Gemini gratuit',
            configured: false,
            model: geminiModel || 'gemini-2.5-flash',
            freeTierNote: 'GEMINI_API_KEY',
          },
          {
            id: 'fallback' as ClientAiProviderId,
            label: 'Moteur local déterministe',
            configured: true,
            model: 'deterministic-local',
            freeTierNote: 'Sans quota',
          },
        ]).map((prov) => {
          const active = preferredProvider === prov.id;
          return (
            <button
              key={prov.id}
              type="button"
              onClick={() => {
                setPreferredProvider(prov.id);
                setSavedFlag(false);
              }}
              className={`text-left p-2.5 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? 'border-emerald-700 bg-white ring-1 ring-emerald-700'
                  : 'border-slate-200 bg-white/70 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-900 truncate">
                  {prov.label}
                </span>
                <span
                  className={`text-[10px] font-medium px-1.5 py-0.5 rounded shrink-0 ${
                    prov.configured
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {prov.configured ? 'Prêt' : 'Clé serveur absente'}
                </span>
              </div>
              <p className="text-[11px] text-slate-500 truncate mt-1 font-mono">
                {prov.model}
              </p>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 pt-1">
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Modèle OpenRouter (:free)
          </label>
          <input
            type="text"
            value={openrouterModel}
            onChange={(e) => {
              setOpenrouterModel(e.target.value);
              setSavedFlag(false);
            }}
            placeholder="meta-llama/llama-3.3-70b-instruct:free"
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-800"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Modèle Groq
          </label>
          <input
            type="text"
            value={groqModel}
            onChange={(e) => {
              setGroqModel(e.target.value);
              setSavedFlag(false);
            }}
            placeholder="llama-3.3-70b-versatile"
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-800"
          />
        </div>
        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Modèle Gemini
          </label>
          <input
            type="text"
            value={geminiModel}
            onChange={(e) => {
              setGeminiModel(e.target.value);
              setSavedFlag(false);
            }}
            placeholder="gemini-2.5-flash"
            className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg font-mono text-slate-800"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <p className="text-[11px] text-slate-500">
          En cas de quota atteint (429), délai dépassé ou clé absente, le serveur bascule automatiquement vers le fournisseur gratuit suivant puis vers le moteur déterministe local. Aucune clé n’est envoyée au navigateur.
        </p>
        <button
          type="button"
          onClick={handleSave}
          disabled={isSaving}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-slate-900 hover:bg-slate-800 text-white disabled:opacity-60 cursor-pointer shrink-0"
        >
          {isSaving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Save className="w-3.5 h-3.5" />
          )}
          <span>Enregistrer</span>
        </button>
      </div>
    </div>
  );
}
