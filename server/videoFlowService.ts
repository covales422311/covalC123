import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { GoogleGenAI, Type } from '@google/genai';
import { resolveServerDataDir } from './dataDir.ts';
import type { Product } from '../src/types/store.ts';

export interface StoryboardScene {
  timecode: string;
  shot: string;
  caption: string;
}

export interface VideoFlowProject {
  id: string;
  title: string;
  productId?: string;
  productName?: string;
  aspectRatio: '16:9' | '9:16';
  durationLabel: string;
  prompt: string;
  voiceover?: string;
  storyboardScenes: StoryboardScene[];
  videoUrl: string;
  sourceType: 'upload' | 'external';
  attachedTargets: string[];
  createdAt: string;
  updatedAt: string;
}

const PROJECTS_FILE = path.join(resolveServerDataDir(), 'video-flow-projects.json');
let cachedProjects: VideoFlowProject[] = [];

export async function loadVideoFlowProjects(): Promise<VideoFlowProject[]> {
  try {
    const raw = await fs.readFile(PROJECTS_FILE, 'utf8');
    const parsed = JSON.parse(raw) as unknown;
    if (Array.isArray(parsed)) {
      cachedProjects = parsed as VideoFlowProject[];
    }
  } catch {
    cachedProjects = [];
  }
  return cachedProjects;
}

async function persistVideoFlowProjects(): Promise<void> {
  const dir = path.dirname(PROJECTS_FILE);
  await fs.mkdir(dir, { recursive: true });
  const tmp = `${PROJECTS_FILE}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(cachedProjects, null, 2), 'utf8');
  await fs.rename(tmp, PROJECTS_FILE);
}

export function listVideoFlowProjects(): VideoFlowProject[] {
  return [...cachedProjects];
}

export async function upsertVideoFlowProject(input: {
  id?: string;
  title: string;
  productId?: string;
  productName?: string;
  aspectRatio?: '16:9' | '9:16';
  durationLabel?: string;
  prompt?: string;
  voiceover?: string;
  storyboardScenes?: StoryboardScene[];
  videoUrl: string;
  sourceType?: 'upload' | 'external';
}): Promise<VideoFlowProject> {
  const now = new Date().toISOString();
  const cleanUrl = String(input.videoUrl || '').trim();
  if (!cleanUrl) {
    throw new Error('URL ou fichier vidéo requis.');
  }
  if (input.id) {
    const existing = cachedProjects.find((p) => p.id === input.id);
    if (existing) {
      existing.title = input.title.trim() || existing.title;
      existing.productId = input.productId ?? existing.productId;
      existing.productName = input.productName ?? existing.productName;
      existing.aspectRatio = input.aspectRatio || existing.aspectRatio;
      existing.durationLabel = input.durationLabel || existing.durationLabel;
      existing.prompt = input.prompt ?? existing.prompt;
      existing.voiceover = input.voiceover ?? existing.voiceover;
      if (Array.isArray(input.storyboardScenes)) {
        existing.storyboardScenes = input.storyboardScenes;
      }
      existing.videoUrl = cleanUrl;
      existing.sourceType = input.sourceType || existing.sourceType;
      existing.updatedAt = now;
      await persistVideoFlowProjects();
      return existing;
    }
  }

  const created: VideoFlowProject = {
    id: `vf-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    title: input.title.trim() || 'Spot Vidéo Catalogue',
    productId: input.productId || undefined,
    productName: input.productName || undefined,
    aspectRatio: input.aspectRatio === '9:16' ? '9:16' : '16:9',
    durationLabel: input.durationLabel || '15s',
    prompt: input.prompt || '',
    voiceover: input.voiceover || '',
    storyboardScenes: Array.isArray(input.storyboardScenes) ? input.storyboardScenes : [],
    videoUrl: cleanUrl,
    sourceType: input.sourceType === 'upload' ? 'upload' : 'external',
    attachedTargets: [],
    createdAt: now,
    updatedAt: now,
  };
  cachedProjects.unshift(created);
  await persistVideoFlowProjects();
  return created;
}

export async function recordVideoProjectAttachment(
  projectId: string,
  targetLabel: string
): Promise<VideoFlowProject | null> {
  const proj = cachedProjects.find((p) => p.id === projectId);
  if (!proj) return null;
  if (!proj.attachedTargets.includes(targetLabel)) {
    proj.attachedTargets.unshift(targetLabel);
  }
  proj.updatedAt = new Date().toISOString();
  await persistVideoFlowProjects();
  return proj;
}

export async function deleteVideoFlowProject(projectId: string): Promise<boolean> {
  const prevLen = cachedProjects.length;
  cachedProjects = cachedProjects.filter((p) => p.id !== projectId);
  if (cachedProjects.length === prevLen) return false;
  await persistVideoFlowProjects();
  return true;
}

export async function generateAdScriptWithGemini(params: {
  companyName: string;
  product?: Product | null;
  aspectRatio: '16:9' | '9:16';
  durationLabel: string;
  tone: string;
  customGoal?: string;
}): Promise<{
  title: string;
  hook: string;
  voiceover: string;
  prompt: string;
  storyboardScenes: StoryboardScene[];
}> {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  const modelName = (process.env.GEMINI_DEFAULT_MODEL || 'gemini-2.5-flash').trim();

  const buildDeterministicFallback = () => {
    const label = params.product?.name.fr || params.companyName;
    const priceLine = params.product
      ? `${params.product.priceEur.toLocaleString('fr-FR')} € TTC · ${params.product.highlights.range.fr}`
      : 'Mobilité électrique homologuée UE · Expédition hubs FR/DE';
    return {
      title: `Spot ${params.aspectRatio} — ${label}`,
      hook: `Passez à la mobilité électrique fiable`,
      voiceover: `${label}. ${priceLine}. Garantie légale, traçabilité batterie UE et livraison assurée depuis Sélestat (FR) et Munich (DE).`,
      prompt: `Plan d'ouverture lumineux sur ${label} en environnement urbain européen (${params.aspectRatio}, ${params.durationLabel}, ton ${params.tone}). Zoom technique sur l'autonomie et la recharge, plan final avec logo et appel à l'action catalogue.`,
      storyboardScenes: [
        {
          timecode: '00:00–00:05',
          shot: 'Travelling urbain large',
          caption: label,
        },
        {
          timecode: '00:05–00:10',
          shot: 'Gros plan batterie & homologation',
          caption: priceLine,
        },
        {
          timecode: '00:10–00:15',
          shot: 'Packshot épuré + signature marque',
          caption: `${params.companyName} · Stock réel FR / DE`,
        },
      ],
    };
  };

  if (!apiKey || apiKey.startsWith('MY_GEMINI_')) {
    console.warn('[AI VideoFlow] GEMINI_API_KEY absent — repli déterministe activé.');
    return buildDeterministicFallback();
  }

  const productContext = params.product
    ? `Produit : ${params.product.name.fr} (${params.product.sku}) — Prix exact ${params.product.priceEur} € TTC (ne jamais inventer de prix différent). Stock réel : ${params.product.stockCount} unité(s). Points forts : ${params.product.highlights.range.fr}, ${params.product.highlights.power.fr}, ${params.product.highlights.maxSpeed.fr}. Homologation : ${params.product.homologation.fr}. Sous-titre : ${params.product.subtitle.fr}.`
    : `Vitrine de marque ${params.companyName} (vélos électriques, trottinettes, scooters L1e/L3e, quadricycles sans permis L6e/L7e et accessoires).`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    const response = await ai.models
      .generateContent({
        model: modelName,
        contents: `Tu es directeur artistique publicitaire e-commerce pour ${params.companyName}.
Rédige un concept vidéo publicitaire complet en français (${params.aspectRatio}, durée cible ${params.durationLabel}, tonalité : ${params.tone}).
${productContext}
${params.customGoal ? `Brief complémentaire : ${params.customGoal}` : ''}
Garde-fous stricts : ne jamais inventer de prix, de stock ni de certificat COC absent des données fournies. Ce contenu est un brouillon soumis à validation humaine avant publication.
Retourne strictement un objet JSON avec : title (titre court du projet), hook (accroche commerciale 5-8 mots), voiceover (texte voix-off complet synchronisé à la durée), prompt (description visuelle détaillée du tournage ou plan caméra plan par plan), et storyboardScenes (tableau de 3 à 4 plans avec timecode, shot, caption).`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              hook: { type: Type.STRING },
              voiceover: { type: Type.STRING },
              prompt: { type: Type.STRING },
              storyboardScenes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    timecode: { type: Type.STRING },
                    shot: { type: Type.STRING },
                    caption: { type: Type.STRING },
                  },
                  required: ['timecode', 'shot', 'caption'],
                },
              },
            },
            required: ['title', 'hook', 'voiceover', 'prompt', 'storyboardScenes'],
          },
        },
      })
      .finally(() => clearTimeout(timer));

    const text = (response.text || '').trim();
    if (!text) {
      throw new Error('Réponse vide reçue du service de rédaction.');
    }
    const parsed = JSON.parse(text) as {
      title: string;
      hook: string;
      voiceover: string;
      prompt: string;
      storyboardScenes: StoryboardScene[];
    };
    return parsed;
  } catch (err) {
    console.warn(
      '[AI VideoFlow] Indisponibilité Gemini — repli déterministe:',
      err instanceof Error ? err.message : String(err)
    );
    return buildDeterministicFallback();
  }
}
