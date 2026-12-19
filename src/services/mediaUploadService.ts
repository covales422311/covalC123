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
  provider: 'cloudinary' | 'supabase' | 'server' | 'local';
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
          provider?: 'cloudinary' | 'supabase' | 'server' | 'local';
          hosted?: boolean;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && data.url) {
          onProgress?.(100);
          resolve({
            url: data.url,
            filename: data.filename || file.name,
            mediaType: data.mediaType || (isVideo ? 'video' : 'image'),
            sizeBytes: Number(data.sizeBytes || file.size),
            hosted: data.hosted ?? data.provider !== 'local',
            provider: data.provider || 'server',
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

export function isCloudHostedMediaUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  return (
    clean.includes('res.cloudinary.com/') ||
    clean.includes('.supabase.co/storage/v1/object/public/')
  );
}

export function isEmbeddableVideoPlatformUrl(url: string): boolean {
  const clean = url.trim().toLowerCase();
  return (
    clean.includes('youtube.com') ||
    clean.includes('youtu.be') ||
    clean.includes('vimeo.com')
  );
}

function dataUrlToFile(dataUrl: string, baseName: string): File | null {
  const match = dataUrl.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/);
  if (!match) return null;
  const mime = match[1];
  const binStr = atob(match[2]);
  const bytes = new Uint8Array(binStr.length);
  for (let i = 0; i < binStr.length; i++) {
    bytes[i] = binStr.charCodeAt(i);
  }
  const ext = mime.includes('png')
    ? '.png'
    : mime.includes('webp')
    ? '.webp'
    : mime.includes('mp4')
    ? '.mp4'
    : '.jpg';
  return new File([bytes], `${baseName}${ext}`, { type: mime });
}

export async function migrateMediaUrlToCloud(
  rawUrl: string,
  token: string,
  options?: {
    mediaType?: 'image' | 'video';
    scraperApiKey?: string;
  }
): Promise<{ url: string; migrated: boolean; hosted: boolean; error?: string }> {
  const clean = (rawUrl || '').trim();
  if (!clean) {
    return { url: '', migrated: false, hosted: false };
  }

  const mediaType = options?.mediaType || 'image';

  if (isCloudHostedMediaUrl(clean)) {
    return {
      url: mediaType === 'image' ? optimizeCloudinaryImageUrl(clean) : clean,
      migrated: false,
      hosted: true,
    };
  }

  if (clean.startsWith('/src/assets/')) {
    return { url: clean, migrated: false, hosted: true };
  }

  if (mediaType === 'video' && isEmbeddableVideoPlatformUrl(clean)) {
    return { url: clean, migrated: false, hosted: true };
  }

  const cloudName = String(import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
  const uploadPreset = String(
    import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || ''
  ).trim();

  if (
    clean.startsWith('data:') &&
    cloudName &&
    uploadPreset &&
    !cloudName.startsWith('your_') &&
    !uploadPreset.startsWith('your_')
  ) {
    const file = dataUrlToFile(clean, `import-${Date.now()}`);
    if (file) {
      try {
        const uploaded = await uploadToCloudinaryWithProgress(
          file,
          cloudName,
          uploadPreset,
          mediaType === 'image'
        );
        return { url: uploaded.url, migrated: true, hosted: true };
      } catch {
        // Fallback to server proxy below
      }
    }
  }

  if (token && token !== 'local-admin-session') {
    try {
      const res = await fetch('/api/admin/media/cloudinary-remote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          url: clean,
          mediaType,
          scraperApiKey: options?.scraperApiKey,
        }),
      });
      const parsed = await safeParseJson<{
        url?: string;
        hosted?: boolean;
        skipped?: boolean;
        error?: string;
      }>(res);
      if (parsed.ok && parsed.data?.url) {
        return {
          url: parsed.data.url,
          migrated: !parsed.data.skipped,
          hosted: Boolean(parsed.data.hosted ?? true),
        };
      }
      return {
        url: clean,
        migrated: false,
        hosted: false,
        error: parsed.error || `HTTP ${res.status}`,
      };
    } catch (err) {
      return {
        url: clean,
        migrated: false,
        hosted: false,
        error: err instanceof Error ? err.message : 'Erreur transfert cloud',
      };
    }
  }

  return {
    url: clean,
    migrated: false,
    hosted: false,
    error: 'Session serveur requise pour migrer les médias vers le cloud.',
  };
}

export async function migrateProductMediaToCloud(
  item: {
    image?: string;
    gallery?: string[];
    videoUrl?: string;
  },
  token: string,
  options?: {
    scraperApiKey?: string;
  }
): Promise<{
  image: string;
  gallery: string[];
  videoUrl: string;
  migratedCount: number;
  failedCount: number;
}> {
  const uniqueGallery: string[] = [];
  const seen = new Set<string>();
  const rawList = [item.image || '', ...(item.gallery || [])]
    .map((u) => (u || '').trim())
    .filter(Boolean);

  for (const u of rawList) {
    if (!seen.has(u)) {
      seen.add(u);
      uniqueGallery.push(u);
    }
  }

  let migratedCount = 0;
  let failedCount = 0;
  const migratedGallery: string[] = [];

  for (const url of uniqueGallery) {
    const res = await migrateMediaUrlToCloud(url, token, {
      mediaType: 'image',
      scraperApiKey: options?.scraperApiKey,
    });
    if (res.migrated) migratedCount += 1;
    if (res.error && !res.hosted) failedCount += 1;
    if (res.url && !migratedGallery.includes(res.url)) {
      migratedGallery.push(res.url);
    }
  }

  let migratedVideoUrl = (item.videoUrl || '').trim();
  if (migratedVideoUrl) {
    const vidRes = await migrateMediaUrlToCloud(migratedVideoUrl, token, {
      mediaType: 'video',
      scraperApiKey: options?.scraperApiKey,
    });
    if (vidRes.migrated) migratedCount += 1;
    if (vidRes.error && !vidRes.hosted) failedCount += 1;
    migratedVideoUrl = vidRes.url;
  }

  return {
    image: migratedGallery[0] || (item.image || '').trim(),
    gallery: migratedGallery,
    videoUrl: migratedVideoUrl,
    migratedCount,
    failedCount,
  };
}
