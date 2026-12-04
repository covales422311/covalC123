import type { HostedMediaItem } from '../types/store';
import { readAndOptimizeImageFile } from '../utils/imageResize';
import { safeParseJson } from './localAdminFallback';

const MAX_IMAGE_BYTES = 15 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

export interface UploadedMediaResult {
  url: string;
  filename: string;
  mediaType: 'image' | 'video';
  sizeBytes: number;
  hosted: boolean;
}

export async function uploadAdminMediaFile(
  file: File,
  token: string,
  options?: { optimizeImageFallback?: boolean }
): Promise<UploadedMediaResult> {
  const isVideo = file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov)$/i.test(file.name);
  const isImage = file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp|gif|svg)$/i.test(file.name);

  if (!isVideo && !isImage) {
    throw new Error(
      'Format non supporté. Utilisez une image (JPG, PNG, WebP, GIF, SVG) ou une vidéo (MP4, WebM, MOV).'
    );
  }

  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    throw new Error('La vidéo dépasse la limite gratuite de 50 Mo.');
  }
  if (isImage && file.size > MAX_IMAGE_BYTES) {
    throw new Error('L’image dépasse la limite de 15 Mo.');
  }

  if (token && token !== 'local-admin-session') {
    try {
      const res = await fetch('/api/admin/media/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type':
            file.type || (isVideo ? 'video/mp4' : 'application/octet-stream'),
          'X-File-Name': encodeURIComponent(file.name),
        },
        body: file,
      });

      if (res.status === 401) {
        throw new Error(
          'Session administrateur expirée. Reconnectez-vous pour héberger des fichiers.'
        );
      }

      const parsed = await safeParseJson<{
        url: string;
        filename: string;
        mediaType: 'image' | 'video';
        sizeBytes: number;
        error?: string;
      }>(res);

      if (parsed.ok && parsed.data?.url) {
        return {
          ...parsed.data,
          hosted: true,
        };
      }

      if (!parsed.apiUnavailable) {
        throw new Error(parsed.error || 'Échec de l’hébergement automatique.');
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('expirée')) {
        throw err;
      }
      // Fall through to local image fallback if allowed
    }
  }

  // Offline / local fallback only for images
  if (isImage && options?.optimizeImageFallback !== false) {
    const dataUrl = await readAndOptimizeImageFile(file, {
      maxWidth: 1000,
      maxHeight: 800,
      quality: 0.85,
      preservePng: true,
    });
    return {
      url: dataUrl,
      filename: file.name,
      mediaType: 'image',
      sizeBytes: file.size,
      hosted: false,
    };
  }

  throw new Error(
    'Connexion serveur requise pour héberger une vidéo. Veuillez vous connecter en mode serveur.'
  );
}

export async function fetchHostedMediaList(
  token: string
): Promise<HostedMediaItem[]> {
  if (!token || token === 'local-admin-session') return [];
  try {
    const res = await fetch('/api/admin/media', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const parsed = await safeParseJson<{ files?: HostedMediaItem[] }>(res);
    if (!parsed.ok) return [];
    return parsed.data?.files || [];
  } catch {
    return [];
  }
}

export async function deleteHostedMediaFile(
  filename: string,
  token: string
): Promise<boolean> {
  if (!token || token === 'local-admin-session') return false;
  try {
    const res = await fetch(
      `/api/admin/media/${encodeURIComponent(filename)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    return res.ok;
  } catch {
    return false;
  }
}
