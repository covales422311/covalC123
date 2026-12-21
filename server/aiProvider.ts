import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { resolveServerDataDir } from './dataDir.ts';

export type AiProviderId = 'openrouter' | 'groq' | 'gemini' | 'fallback';

export interface PersistedAiConfig {
  preferredProvider: AiProviderId;
  openrouterModel: string;
  groqModel: string;
  geminiModel: string;
  updatedAt: string;
}

export interface PublicAiProviderStatus {
  id: AiProviderId;
  label: string;
  configured: boolean;
  model: string;
  freeTierNote: string;
}

export interface PublicAiConfigStatus {
  preferredProvider: AiProviderId;
  models: {
    openrouter: string;
    groq: string;
    gemini: string;
  };
  providers: PublicAiProviderStatus[];
  updatedAt: string;
}

export interface GenerateJsonResult<T> {
  data: T;
  providerUsed: AiProviderId;
  modelUsed: string;
  fallbackReason?: string;
}

export const DEFAULT_OPENROUTER_MODEL = 'meta-llama/llama-3.3-70b-instruct:free';
export const DEFAULT_GROQ_MODEL = 'llama-3.3-70b-versatile';
export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';

const AI_CONFIG_FILE = path.join(resolveServerDataDir(), 'ai-config.json');

const VALID_PROVIDERS: readonly AiProviderId[] = [
  'openrouter',
  'groq',
  'gemini',
  'fallback',
];

function isValidProviderId(val: unknown): val is AiProviderId {
  return (
    typeof val === 'string' &&
    (VALID_PROVIDERS as readonly string[]).includes(val)
  );
}

function isConfiguredKey(value: string | undefined, blockedPrefixes: string[] = []): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed || trimmed.length < 8) return false;
  return !blockedPrefixes.some((p) => trimmed.startsWith(p));
}

function getEnvDefaults(): PersistedAiConfig {
  const rawEnvProvider = (process.env.AI_PROVIDER || '').trim().toLowerCase();
  const preferredProvider: AiProviderId = isValidProviderId(rawEnvProvider)
    ? rawEnvProvider
    : isConfiguredKey(process.env.OPENROUTER_API_KEY)
    ? 'openrouter'
    : isConfiguredKey(process.env.GROQ_API_KEY)
    ? 'groq'
    : isConfiguredKey(process.env.GEMINI_API_KEY, ['MY_GEMINI_'])
    ? 'gemini'
    : 'fallback';

  return {
    preferredProvider,
    openrouterModel:
      (process.env.OPENROUTER_MODEL || '').trim() || DEFAULT_OPENROUTER_MODEL,
    groqModel: (process.env.GROQ_MODEL || '').trim() || DEFAULT_GROQ_MODEL,
    geminiModel:
      (process.env.GEMINI_DEFAULT_MODEL || '').trim() || DEFAULT_GEMINI_MODEL,
    updatedAt: new Date().toISOString(),
  };
}

let cachedConfig: PersistedAiConfig = getEnvDefaults();

export async function loadAiConfig(): Promise<PersistedAiConfig> {
  const envDefaults = getEnvDefaults();
  try {
    const raw = await fs.readFile(AI_CONFIG_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedAiConfig>;
    cachedConfig = {
      preferredProvider: isValidProviderId(parsed.preferredProvider)
        ? parsed.preferredProvider
        : envDefaults.preferredProvider,
      openrouterModel:
        typeof parsed.openrouterModel === 'string' && parsed.openrouterModel.trim()
          ? parsed.openrouterModel.trim().slice(0, 120)
          : envDefaults.openrouterModel,
      groqModel:
        typeof parsed.groqModel === 'string' && parsed.groqModel.trim()
          ? parsed.groqModel.trim().slice(0, 120)
          : envDefaults.groqModel,
      geminiModel:
        typeof parsed.geminiModel === 'string' && parsed.geminiModel.trim()
          ? parsed.geminiModel.trim().slice(0, 120)
          : envDefaults.geminiModel,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : envDefaults.updatedAt,
    };
  } catch {
    cachedConfig = envDefaults;
  }
  return cachedConfig;
}

export async function saveAiConfig(
  patch: Partial<{
    preferredProvider: AiProviderId;
    openrouterModel: string;
    groqModel: string;
    geminiModel: string;
  }>
): Promise<PersistedAiConfig> {
  const current = cachedConfig;
  const next: PersistedAiConfig = {
    preferredProvider: isValidProviderId(patch.preferredProvider)
      ? patch.preferredProvider
      : current.preferredProvider,
    openrouterModel:
      typeof patch.openrouterModel === 'string' && patch.openrouterModel.trim()
        ? patch.openrouterModel.trim().slice(0, 120)
        : current.openrouterModel,
    groqModel:
      typeof patch.groqModel === 'string' && patch.groqModel.trim()
        ? patch.groqModel.trim().slice(0, 120)
        : current.groqModel,
    geminiModel:
      typeof patch.geminiModel === 'string' && patch.geminiModel.trim()
        ? patch.geminiModel.trim().slice(0, 120)
        : current.geminiModel,
    updatedAt: new Date().toISOString(),
  };

  cachedConfig = next;
  const dir = path.dirname(AI_CONFIG_FILE);
  await fs.mkdir(dir, { recursive: true });
  const tmp = `${AI_CONFIG_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(next, null, 2), 'utf8');
  await fs.rename(tmp, AI_CONFIG_FILE);
  return next;
}

export function getPublicAiConfigStatus(): PublicAiConfigStatus {
  const cfg = cachedConfig;
  const hasOpenRouter = isConfiguredKey(process.env.OPENROUTER_API_KEY);
  const hasGroq = isConfiguredKey(process.env.GROQ_API_KEY);
  const hasGemini = isConfiguredKey(process.env.GEMINI_API_KEY, ['MY_GEMINI_']);

  return {
    preferredProvider: cfg.preferredProvider,
    models: {
      openrouter: cfg.openrouterModel,
      groq: cfg.groqModel,
      gemini: cfg.geminiModel,
    },
    providers: [
      {
        id: 'openrouter',
        label: 'OpenRouter (Modèles gratuits :free)',
        configured: hasOpenRouter,
        model: cfg.openrouterModel,
        freeTierNote: 'Compatible OpenAI Chat Completions (OPENROUTER_API_KEY)',
      },
      {
        id: 'groq',
        label: 'Groq (Inférence gratuite rapide)',
        configured: hasGroq,
        model: cfg.groqModel,
        freeTierNote: 'Compatible OpenAI Chat Completions (GROQ_API_KEY)',
      },
      {
        id: 'gemini',
        label: 'Google Gemini (Offre gratuite)',
        configured: hasGemini,
        model: cfg.geminiModel,
        freeTierNote: 'Clé serveur GEMINI_API_KEY',
      },
      {
        id: 'fallback',
        label: 'Moteur déterministe local',
        configured: true,
        model: 'deterministic-local',
        freeTierNote: 'Stock réel, homologations et compatibilités vérifiées sans quota',
      },
    ],
    updatedAt: cfg.updatedAt,
  };
}

function getProviderCascadeOrder(preferred: AiProviderId): AiProviderId[] {
  if (preferred === 'fallback') return [];
  const candidates: AiProviderId[] = ['openrouter', 'groq', 'gemini'];
  return [preferred, ...candidates.filter((p) => p !== preferred)];
}

function extractJsonText(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const fencedMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fencedMatch && fencedMatch[1]) {
    return fencedMatch[1].trim();
  }
  return trimmed;
}

async function callOpenAiCompatibleJson(params: {
  url: string;
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  timeoutMs: number;
  extraHeaders?: Record<string, string>;
}): Promise<string> {
  const res = await fetch(params.url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
      ...(params.extraHeaders || {}),
    },
    body: JSON.stringify({
      model: params.model,
      temperature: 0.25,
      messages: [
        {
          role: 'system',
          content: `${params.systemInstruction}\nRéponds STRICTEMENT avec un JSON valide (aucun texte avant ou après).`,
        },
        {
          role: 'user',
          content: params.prompt,
        },
      ],
    }),
    signal: AbortSignal.timeout(params.timeoutMs),
  });

  if (res.status === 429) {
    throw new Error('Quota dépassé (HTTP 429)');
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}${errText ? ` — ${errText.slice(0, 140)}` : ''}`);
  }

  const body = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = body.choices?.[0]?.message?.content || '';
  if (!content.trim()) {
    throw new Error('Réponse vide');
  }
  return content;
}

async function callGeminiJson(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  timeoutMs: number;
  geminiParts?: unknown[];
  responseSchema?: Record<string, unknown>;
}): Promise<string> {
  const ai = new GoogleGenAI({
    apiKey: params.apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), params.timeoutMs);
  try {
    const response = await ai.models.generateContent({
      model: params.model,
      contents:
        params.geminiParts && params.geminiParts.length > 0
          ? ({ parts: params.geminiParts } as never)
          : params.prompt,
      config: {
        systemInstruction: params.systemInstruction,
        responseMimeType: 'application/json',
        ...(params.responseSchema
          ? { responseSchema: params.responseSchema as never }
          : {}),
      },
    });
    const text = (response.text || '').trim();
    if (!text) {
      throw new Error('Réponse vide');
    }
    return text;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateJsonWithFallback<T>(params: {
  taskLabel: string;
  systemInstruction: string;
  prompt: string;
  fallbackData: () => T;
  validate?: (parsed: unknown) => T | null;
  timeoutMs?: number;
  geminiParts?: unknown[];
  responseSchema?: Record<string, unknown>;
}): Promise<GenerateJsonResult<T>> {
  const timeoutMs = Math.min(30000, Math.max(4000, params.timeoutMs ?? 15000));
  const cfg = cachedConfig;
  const order = getProviderCascadeOrder(cfg.preferredProvider);

  if (order.length === 0) {
    return {
      data: params.fallbackData(),
      providerUsed: 'fallback',
      modelUsed: 'deterministic-local',
      fallbackReason: 'Mode déterministe local sélectionné',
    };
  }

  const failures: string[] = [];

  for (const provider of order) {
    try {
      let rawText = '';
      let modelUsed = '';

      if (provider === 'openrouter') {
        const key = (process.env.OPENROUTER_API_KEY || '').trim();
        if (!isConfiguredKey(key)) {
          failures.push('openrouter: clé absente');
          continue;
        }
        modelUsed = cfg.openrouterModel || DEFAULT_OPENROUTER_MODEL;
        rawText = await callOpenAiCompatibleJson({
          url: 'https://openrouter.ai/api/v1/chat/completions',
          apiKey: key,
          model: modelUsed,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          timeoutMs,
          extraHeaders: {
            'HTTP-Referer': process.env.APP_URL || 'http://localhost:3000',
            'X-Title': 'Freiheitssport Mobility',
          },
        });
      } else if (provider === 'groq') {
        const key = (process.env.GROQ_API_KEY || '').trim();
        if (!isConfiguredKey(key)) {
          failures.push('groq: clé absente');
          continue;
        }
        modelUsed = cfg.groqModel || DEFAULT_GROQ_MODEL;
        rawText = await callOpenAiCompatibleJson({
          url: 'https://api.groq.com/openai/v1/chat/completions',
          apiKey: key,
          model: modelUsed,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          timeoutMs,
        });
      } else if (provider === 'gemini') {
        const key = (process.env.GEMINI_API_KEY || '').trim();
        if (!isConfiguredKey(key, ['MY_GEMINI_'])) {
          failures.push('gemini: clé absente');
          continue;
        }
        modelUsed = cfg.geminiModel || DEFAULT_GEMINI_MODEL;
        rawText = await callGeminiJson({
          apiKey: key,
          model: modelUsed,
          systemInstruction: params.systemInstruction,
          prompt: params.prompt,
          timeoutMs,
          geminiParts: params.geminiParts,
          responseSchema: params.responseSchema,
        });
      } else {
        continue;
      }

      const jsonText = extractJsonText(rawText);
      const parsed = JSON.parse(jsonText) as unknown;
      if (params.validate) {
        const validated = params.validate(parsed);
        if (validated === null) {
          throw new Error('Schéma JSON inattendu');
        }
        return { data: validated, providerUsed: provider, modelUsed };
      }

      return { data: parsed as T, providerUsed: provider, modelUsed };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      failures.push(`${provider}: ${msg}`);
      console.warn(`[AI Router · ${params.taskLabel}] ${provider} indisponible (${msg}), bascule suivante…`);
    }
  }

  return {
    data: params.fallbackData(),
    providerUsed: 'fallback',
    modelUsed: 'deterministic-local',
    fallbackReason: failures.join(' | ') || 'Aucun fournisseur IA configuré',
  };
}
