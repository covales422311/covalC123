import fs from 'node:fs/promises';
import path from 'node:path';
import type { Product } from '../src/types/store.ts';
import { resolveServerDataDir } from './dataDir.ts';
import {
  buildAlgorithmicMockCategory,
  buildAlgorithmicMockOpportunities,
  DEFAULT_CONNECTOR_CONFIG,
  type MarketOpportunityItem,
  type SourcingCacheState,
  type SourcingConnectorConfig,
  type SourcingModelSuggestion,
  type SourcingVehicleCategory,
} from '../src/services/sourcingProvider.ts';

export type {
  MarketOpportunityItem,
  SourcingCacheState,
  SourcingConnectorConfig,
  SourcingModelSuggestion,
  SourcingVehicleCategory,
};

const DATA_DIR = resolveServerDataDir();
const SOURCING_CACHE_FILE = path.join(DATA_DIR, 'sourcing-cache.json');

function buildInitialCacheState(): SourcingCacheState {
  const now = new Date().toISOString();
  const opp = buildAlgorithmicMockOpportunities();
  return {
    byCategory: {
      quadricycles: buildAlgorithmicMockCategory('quadricycles'),
      ebikes: buildAlgorithmicMockCategory('ebikes'),
      scooters: buildAlgorithmicMockCategory('scooters'),
      electric_scooters: buildAlgorithmicMockCategory('electric_scooters'),
      evolutive: buildAlgorithmicMockCategory('evolutive'),
    },
    categoryUpdatedAt: {
      quadricycles: now,
      ebikes: now,
      scooters: now,
      electric_scooters: now,
      evolutive: now,
    },
    opportunities: opp.opportunities,
    opportunitySources: opp.sources,
    opportunitiesUpdatedAt: now,
    connectorConfig: { ...DEFAULT_CONNECTOR_CONFIG },
  };
}

let cacheState: SourcingCacheState = buildInitialCacheState();

export async function loadSourcingCache(): Promise<SourcingCacheState> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    const raw = await fs.readFile(SOURCING_CACHE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<SourcingCacheState>;
    const defaults = buildInitialCacheState();
    const hasAnyCategory =
      parsed.byCategory && Object.keys(parsed.byCategory).length > 0;
    const hasOpps =
      Array.isArray(parsed.opportunities) && parsed.opportunities.length > 0;

    cacheState = {
      byCategory: hasAnyCategory
        ? { ...defaults.byCategory, ...parsed.byCategory }
        : defaults.byCategory,
      categoryUpdatedAt: hasAnyCategory
        ? { ...defaults.categoryUpdatedAt, ...(parsed.categoryUpdatedAt || {}) }
        : defaults.categoryUpdatedAt,
      opportunities: hasOpps ? parsed.opportunities! : defaults.opportunities,
      opportunitySources:
        Array.isArray(parsed.opportunitySources) &&
        parsed.opportunitySources.length > 0
          ? parsed.opportunitySources
          : defaults.opportunitySources,
      opportunitiesUpdatedAt:
        parsed.opportunitiesUpdatedAt || defaults.opportunitiesUpdatedAt,
      connectorConfig: {
        ...DEFAULT_CONNECTOR_CONFIG,
        ...(parsed.connectorConfig || {}),
      },
    };
  } catch {
    cacheState = buildInitialCacheState();
    await persistSourcingCache();
  }
  return cacheState;
}

async function persistSourcingCache(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  const tmpFile = `${SOURCING_CACHE_FILE}.${Date.now()}.tmp`;
  await fs.writeFile(tmpFile, JSON.stringify(cacheState, null, 2), 'utf8');
  await fs.rename(tmpFile, SOURCING_CACHE_FILE);
}

export function getSourcingCache(): SourcingCacheState {
  return cacheState;
}

export async function updateSourcingConnectorConfig(
  patch: Partial<SourcingConnectorConfig>
): Promise<SourcingConnectorConfig> {
  const current = cacheState.connectorConfig || { ...DEFAULT_CONNECTOR_CONFIG };
  const next: SourcingConnectorConfig = {
    mode:
      patch.mode === 'external_api' || patch.mode === 'algorithmic_mock'
        ? patch.mode
        : current.mode,
    providerLabel:
      typeof patch.providerLabel === 'string' && patch.providerLabel.trim()
        ? patch.providerLabel.trim().slice(0, 120)
        : current.providerLabel,
    externalEndpointUrl:
      typeof patch.externalEndpointUrl === 'string'
        ? patch.externalEndpointUrl.trim().slice(0, 500)
        : current.externalEndpointUrl,
    timeoutMs:
      typeof patch.timeoutMs === 'number' && Number.isFinite(patch.timeoutMs)
        ? Math.min(30000, Math.max(3000, Math.round(patch.timeoutMs)))
        : current.timeoutMs,
  };
  cacheState.connectorConfig = next;
  await persistSourcingCache();
  return next;
}

async function callExternalConnector<T>(
  endpointUrl: string,
  payload: Record<string, unknown>,
  timeoutMs: number
): Promise<T> {
  const cleanUrl = endpointUrl.trim();
  if (!cleanUrl || !/^https?:\/\//i.test(cleanUrl)) {
    throw new Error(
      'Aucune URL de connecteur API externe valide configurée. Passez en "Mode Aperçu Algorithmique (2 exemples)" ou renseignez une URL HTTPS (Google Search / API Fournisseurs).'
    );
  }
  const res = await fetch(cleanUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(Math.min(30000, Math.max(3000, timeoutMs))),
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `Le connecteur API externe a répondu HTTP ${res.status}${text ? `: ${text.slice(0, 180)}` : ''}`
    );
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error('Réponse non-JSON reçue du connecteur API externe.');
  }
}

export async function analyzeCategorySourcing(
  category: SourcingVehicleCategory,
  existingProducts: Product[],
  companyName: string,
  overrideConnector?: Partial<SourcingConnectorConfig>
): Promise<{
  category: SourcingVehicleCategory;
  models: SourcingModelSuggestion[];
  updatedAt: string;
}> {
  const activeConfig: SourcingConnectorConfig = {
    ...(cacheState.connectorConfig || DEFAULT_CONNECTOR_CONFIG),
    ...(overrideConnector || {}),
  };

  let models: SourcingModelSuggestion[];

  if (activeConfig.mode === 'external_api') {
    const extRes = await callExternalConnector<{
      models?: SourcingModelSuggestion[];
    }>(
      activeConfig.externalEndpointUrl,
      {
        action: 'analyze_category',
        category,
        companyName,
        existingSkus: existingProducts.map((p) => p.sku),
      },
      activeConfig.timeoutMs
    );
    if (!Array.isArray(extRes.models) || extRes.models.length === 0) {
      throw new Error(
        'Le connecteur API externe n’a retourné aucun modèle pour cette catégorie.'
      );
    }
    models = extRes.models;
  } else {
    // Mode algorithmique sans timeout : 2 exemples complets prêts à importer
    const existingSkus = new Set(existingProducts.map((p) => p.sku));
    models = buildAlgorithmicMockCategory(category).map((item, idx) => {
      const uniqueSku = existingSkus.has(item.sku)
        ? `${item.sku}-V${idx + 2}`
        : item.sku;
      return { ...item, sku: uniqueSku };
    });
  }

  const updatedAt = new Date().toISOString();
  cacheState.byCategory[category] = models;
  cacheState.categoryUpdatedAt[category] = updatedAt;
  await persistSourcingCache();

  return { category, models, updatedAt };
}

export async function scanMarketOpportunities(
  existingProducts: Product[],
  companyName: string,
  focusPrompt?: string,
  overrideConnector?: Partial<SourcingConnectorConfig>
): Promise<{
  opportunities: MarketOpportunityItem[];
  sources: { title: string; uri: string }[];
  updatedAt: string;
}> {
  const activeConfig: SourcingConnectorConfig = {
    ...(cacheState.connectorConfig || DEFAULT_CONNECTOR_CONFIG),
    ...(overrideConnector || {}),
  };

  let opportunities: MarketOpportunityItem[];
  let sources: { title: string; uri: string }[] = [];

  if (activeConfig.mode === 'external_api') {
    const extRes = await callExternalConnector<{
      opportunities?: MarketOpportunityItem[];
      sources?: { title: string; uri: string }[];
    }>(
      activeConfig.externalEndpointUrl,
      {
        action: 'market_opportunities',
        companyName,
        focusPrompt: focusPrompt || '',
        existingSkus: existingProducts.map((p) => p.sku),
      },
      activeConfig.timeoutMs
    );
    if (!Array.isArray(extRes.opportunities) || extRes.opportunities.length === 0) {
      throw new Error(
        'Le connecteur API externe n’a retourné aucune opportunité marché.'
      );
    }
    opportunities = extRes.opportunities;
    sources = Array.isArray(extRes.sources) ? extRes.sources : [];
  } else {
    const mock = buildAlgorithmicMockOpportunities(focusPrompt);
    opportunities = mock.opportunities;
    sources = mock.sources;
  }

  const updatedAt = new Date().toISOString();
  cacheState.opportunities = opportunities;
  cacheState.opportunitySources = sources.slice(0, 8);
  cacheState.opportunitiesUpdatedAt = updatedAt;
  await persistSourcingCache();

  return {
    opportunities,
    sources: cacheState.opportunitySources,
    updatedAt,
  };
}
