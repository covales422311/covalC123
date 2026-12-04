import type { HostedMediaItem } from '../types/store';
import { readAndOptimizeImageFile } from '../utils/imageResize';
import { safeParseJson } from './localAdminFallback';

const MAX_IMAGE_BYTES = 20 * 1024 * 1024;
const MAX_VIDEO_BYTES = 100 * 1024 * 1024;

export interface UploadedMediaResult {
  url: string;
  filename: string;
  mediaType: 'image' | 'video';
  sizeBytes: number;
  hosted: boolean;
  provider: 'cloudinary' | 'server' | 'local';
}

export function isCloudinaryConfigured(): boolean {
  const cloud = String(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
  const preset = String(import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || '').trim();
  return (
    Boolean(cloud) &&
    Boolean(preset) &&
    !cloud.startsWith('your_') &&
    !preset.startsWith('your_')
  );
}

/**
 * Injects Cloudinary f_auto,q_auto transformation right after /upload/ on image URLs
 * so browsers receive lightweight WebP/AVIF automatically.
 */
export function optimizeCloudinaryImageUrl(secureUrl: string): string {
  const trimmed = secureUrl.trim();
  if (!trimmed.includes('/upload/')) return trimmed;
  if (trimmed.includes('/upload/f_auto')) return trimmed;
  return trimmed.replace('/upload/', '/upload/f_auto,q_auto/');
}

function uploadToCloudinaryWithProgress(
  file: File,
  cloudName: string,
  uploadPreset: string,
  isImage: boolean,
  onProgress?: (percent: number) => void
): Promise<UploadedMediaResult> {
  return new Promise((resolve, reject) => {
    const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(
      cloudName
    )}/auto/upload`;
    const formData = new FormData();
    formData.append('file', file);
    formData.append('upload_preset', uploadPreset);

    const xhr = new XMLHttpRequest();
    xhr.open('POST', endpoint);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText || '{}') as {
          secure_url?: string;
          original_filename?: string;
          resource_type?: string;
          bytes?: number;
          error?: { message?: string };
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.secure_url) {
          onProgress?.(100);
          const detectedImage =
            data.resource_type === 'image' ||
            (data.resource_type !== 'video' && isImage);
          const finalUrl = detectedImage
            ? optimizeCloudinaryImageUrl(data.secure_url)
            : data.secure_url;
          resolve({
            url: finalUrl,
            filename: data.original_filename || file.name,
            mediaType: detectedImage ? 'image' : 'video',
            sizeBytes: Number(data.bytes || file.size),
            hosted: true,
            provider: 'cloudinary',
          });
          return;
        }
        reject(
          new Error(
            data.error?.message ||
              `Erreur Cloudinary (${xhr.status}). Vérifiez VITE_CLOUDINARY_CLOUD_NAME et VITE_CLOUDINARY_UPLOAD_PRESET (Unsigned).`
          )
        );
      } catch {
        reject(new Error(`Réponse Cloudinary invalide (${xhr.status}).`));
      }
    };

    xhr.onerror = () => {
      reject(new Error('Erreur réseau lors de l’envoi vers Cloudinary.'));
    };

    onProgress?.(2);
    xhr.send(formData);
  });
}

function uploadToLocalServerWithProgress(
  file: File,
  token: string,
  isVideo: boolean,
  onProgress?: (percent: number) => void
): Promise<UploadedMediaResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/admin/media/upload');
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader(
      'Content-Type',
      file.type || (isVideo ? 'video/mp4' : 'application/octet-stream')
    );
    xhr.setRequestHeader('X-File-Name', encodeURIComponent(file.name));

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress?.(pct);
      }
    };

    xhr.onload = () => {
      if (xhr.status === 401) {
        reject(
          new Error(
            'Session administrateur expirée. Reconnectez-vous pour héberger des fichiers.'
          )
        );
        return;
      }
      const ct = (xhr.getResponseHeader('content-type') || '').toLowerCase();
      if (xhr.status === 404 || ct.includes('text/html')) {
        reject(new Error('API_UNAVAILABLE'));
        return;
      }
      try {
        const data = JSON.parse(xhr.responseText || '{}') as {
          url?: string;
          filename?: string;
          mediaType?: 'image' | 'video';
          sizeBytes?: number;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          onProgress?.(100);
          resolve({
            url: data.url,
            filename: data.filename || file.name,
            mediaType: data.mediaType || (isVideo ? 'video' : 'image'),
            sizeBytes: Number(data.sizeBytes || file.size),
            hosted: true,
            provider: 'server',
          });
          return;
        }
        reject(new Error(data.error || `Échec de l’envoi (${xhr.status}).`));
      } catch {
        reject(new Error('API_UNAVAILABLE'));
      }
    };

    xhr.onerror = () => {
      reject(new Error('API_UNAVAILABLE'));
    };

    onProgress?.(2);
    xhr.send(file);
  });
}

export async function uploadAdminMediaFile(
  file: File,
  token: string,
  options?: {
    optimizeImageFallback?: boolean;
    onProgress?: (percent: number) => void;
  }
): Promise<UploadedMediaResult> {
  const isVideo =
    file.type.startsWith('video/') || /\.(mp4|webm|ogg|mov|m4v)$/i.test(file.name);
  const isImage =
    file.type.startsWith('image/') ||
    /\.(jpg|jpeg|png|webp|avif|gif|svg)$/i.test(file.name);

  if (!isVideo && !isImage) {
    throw new Error(
      'Format non supporté. Sélectionnez une image (JPG, PNG, WebP, SVG) ou une vidéo (MP4, WebM, MOV).'
    );
  }

  if (isVideo && file.size > MAX_VIDEO_BYTES) {
    throw new Error('La vidéo dépasse la limite autorisée de 100 Mo.');
  }
  if (isImage && file.size > MAX_IMAGE_BYTES) {
    throw new Error('L’image dépasse la limite autorisée de 20 Mo.');
  }

  const cloudName = String(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
  const uploadPreset = String(
    import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || ''
  ).trim();

  // 1. Direct Cloudinary upload (FormData POST -> /auto/upload + f_auto,q_auto for images)
  if (
    cloudName &&
    uploadPreset &&
    !cloudName.startsWith('your_') &&
    !uploadPreset.startsWith('your_')
  ) {
    return uploadToCloudinaryWithProgress(
      file,
      cloudName,
      uploadPreset,
      isImage,
      options?.onProgress
    );
  }

  // 2. Fallback: Express /uploads server endpoint with live XHR upload progress
  if (token && token !== 'local-admin-session') {
    try {
      return await uploadToLocalServerWithProgress(
        file,
        token,
        isVideo,
        options?.onProgress
      );
    } catch (err) {
      if (
        err instanceof Error &&
        err.message !== 'API_UNAVAILABLE'
      ) {
        throw err;
      }
    }
  }

  // 3. Offline / static fallback for images only
  if (isImage && options?.optimizeImageFallback !== false) {
    options?.onProgress?.(40);
    const dataUrl = await readAndOptimizeImageFile(file, {
      maxWidth: 1000,
      maxHeight: 800,
      quality: 0.85,
      preservePng: true,
    });
    options?.onProgress?.(100);
    return {
      url: dataUrl,
      filename: file.name,
      mediaType: 'image',
      sizeBytes: file.size,
      hosted: false,
      provider: 'local',
    };
  }

  throw new Error(
    'Configurez VITE_CLOUDINARY_CLOUD_NAME & VITE_CLOUDINARY_UPLOAD_PRESET (ou connectez-vous au serveur API) pour héberger une vidéo.'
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
