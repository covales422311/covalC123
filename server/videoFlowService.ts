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
  if (!apiKey || apiKey.startsWith('MY_GEMINI_')) {
    throw new Error(
      'Clé API Gemini absente sur le serveur : impossible de générer le script publicitaire.'
    );
  }

  const productContext = params.product
    ? `Produit : ${params.product.name.fr} (${params.product.sku}) — Prix ${params.product.priceEur} € TTC. Points forts : ${params.product.highlights.range.fr}, ${params.product.highlights.power.fr}, ${params.product.highlights.maxSpeed.fr}. Sous-titre : ${params.product.subtitle.fr}.`
    : `Vitrine de marque ${params.companyName} (vélos électriques, trottinettes, quadricycles sans permis L6e et accessoires).`;

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: `Tu es directeur artistique publicitaire e-commerce pour ${params.companyName}.
Rédige un concept vidéo publicitaire complet en français (${params.aspectRatio}, durée cible ${params.durationLabel}, tonalité : ${params.tone}).
${productContext}
${params.customGoal ? `Brief complémentaire : ${params.customGoal}` : ''}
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
  });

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
}
