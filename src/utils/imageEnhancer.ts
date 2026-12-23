/**
 * Image sharpening, smart framing & high-res CDN upscaling for imported catalog items.
 * - Upgrades low-res Shopify / WordPress / WooCommerce / Cloudinary resize URLs to crisp originals.
 * - Attempts gentle Canvas unsharp-mask sharpening + centered 4:3 smart framing when CORS allows,
 *   always falling back cleanly to the upscaled original URL so imports never fail or break.
 */

export function upscaleProductImageUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;

  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    const path = u.pathname;

    // 1. Shopify CDN: remove resize suffix & bump tiny width query params
    if (host.includes('cdn.shopify.com') || path.includes('/cdn/shop/')) {
      u.pathname = path.replace(
        /_(?:pico|icon|thumb|small|compact|medium|large|[1-9]\d{1,2}x\d*|x[1-9]\d{1,2})(\.(?:jpe?g|png|webp))$/i,
        '$1'
      );
      const wParam = Number(u.searchParams.get('width') || '0');
      if (wParam > 0 && wParam < 1200) {
        u.searchParams.set('width', '1600');
      }
      return u.toString();
    }

    // 2. WordPress / WooCommerce thumbnails: strip -300x300 suffix
    if (path.includes('/wp-content/uploads/')) {
      u.pathname = path.replace(/-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp))$/i, '$1');
      return u.toString();
    }

    // 3. Cloudinary: request best quality & crisp auto-framed 1200x900 (4:3)
    if (host.includes('res.cloudinary.com') && path.includes('/image/upload/')) {
      if (!/\/(?:e_sharpen|q_auto|w_1200)/.test(path)) {
        u.pathname = path.replace(
          '/image/upload/',
          '/image/upload/f_auto,q_auto:best,c_pad,b_white,w_1200,h_900,e_sharpen:60/'
        );
      }
      return u.toString();
    }

    // 4. Generic query-string thumbnails (?w=300 / ?width=250)
    for (const key of ['w', 'width']) {
      const val = Number(u.searchParams.get(key) || '0');
      if (val > 0 && val < 900) {
        u.searchParams.set(key, '1200');
      }
    }
    return u.toString();
  } catch {
    return trimmed;
  }
}

export interface EnhancedImageResult {
  url: string;
  wasUpscaled: boolean;
  wasSharpened: boolean;
  width?: number;
  height?: number;
}

/**
 * Lightweight 3x3 sharpening convolution (unsharp emphasis) for soft/slightly blurry photos.
 * Only applied when CORS permits canvas readback and natural dimensions are small/soft.
 */
function applyUnsharpConvolution(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const src = imgData.data;
  const out = new Uint8ClampedArray(src.length);
  // Subtle crisp kernel (strength 0.35): preserves natural colors without halos
  const a = -0.35;
  const c = 1 - 4 * a;

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const idx = (y * w + x) * 4;
      if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
        out[idx] = src[idx];
        out[idx + 1] = src[idx + 1];
        out[idx + 2] = src[idx + 2];
        out[idx + 3] = src[idx + 3];
        continue;
      }
      for (let ch = 0; ch < 3; ch += 1) {
        const val =
          src[idx + ch] * c +
          src[idx - 4 + ch] * a +
          src[idx + 4 + ch] * a +
          src[idx - w * 4 + ch] * a +
          src[idx + w * 4 + ch] * a;
        out[idx + ch] = Math.max(0, Math.min(255, Math.round(val)));
      }
      out[idx + 3] = src[idx + 3];
    }
  }
  imgData.data.set(out);
  ctx.putImageData(imgData, 0, 0);
}

/**
 * Enhances a product image URL for storefront import:
 * 1) Upscales CDN URL to sharpest available original.
 * 2) When browser CORS permits and photo is small (< 900px wide), centers it on a crisp
 *    white 1200x900 (4:3) canvas frame with gentle sharpening and returns a JPEG data URL
 *    (which migrateProductMediaToCloud uploads to Cloudinary cleanly).
 *    Otherwise gracefully returns the upscaled HTTPS URL.
 */
export async function enhanceAndFrameProductImage(
  rawUrl: string
): Promise<EnhancedImageResult> {
  const upscaled = upscaleProductImageUrl(rawUrl);
  const wasUpscaled = upscaled !== rawUrl;
  if (!upscaled || upscaled.startsWith('/') || typeof document === 'undefined') {
    return { url: upscaled || rawUrl, wasUpscaled, wasSharpened: false };
  }

  return new Promise<EnhancedImageResult>((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timer = window.setTimeout(() => {
      resolve({ url: upscaled, wasUpscaled, wasSharpened: false });
    }, 4500);

    img.onload = () => {
      window.clearTimeout(timer);
      const nw = img.naturalWidth;
      const nh = img.naturalHeight;
      // Already crisp high-resolution photo: keep original upscaled URL directly
      if (nw >= 900 && nh >= 600) {
        resolve({ url: upscaled, wasUpscaled, wasSharpened: false, width: nw, height: nh });
        return;
      }
      try {
        const targetW = 1200;
        const targetH = 900;
        const canvas = document.createElement('canvas');
        canvas.width = targetW;
        canvas.height = targetH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve({ url: upscaled, wasUpscaled, wasSharpened: false, width: nw, height: nh });
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        // Contain & center nicely with slight breathing margin (92%)
        const scale = Math.min((targetW * 0.92) / nw, (targetH * 0.92) / nh);
        const drawW = Math.round(nw * scale);
        const drawH = Math.round(nh * scale);
        const dx = Math.round((targetW - drawW) / 2);
        const dy = Math.round((targetH - drawH) / 2);
        ctx.drawImage(img, dx, dy, drawW, drawH);
        applyUnsharpConvolution(ctx, targetW, targetH);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.9);
        resolve({
          url: dataUrl,
          wasUpscaled: true,
          wasSharpened: true,
          width: targetW,
          height: targetH,
        });
      } catch {
        // Cross-origin tainted canvas: safely keep upscaled HTTPS URL
        resolve({ url: upscaled, wasUpscaled, wasSharpened: false, width: nw, height: nh });
      }
    };

    img.onerror = () => {
      window.clearTimeout(timer);
      resolve({ url: upscaled, wasUpscaled, wasSharpened: false });
    };

    img.src = upscaled;
  });
}

/**
 * Deduplicates product gallery URLs while upscaling every entry to sharpest resolution.
 */
export function normalizeAndDedupeGallery(urls: string[], maxCount = 20): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of urls) {
    const upscaled = upscaleProductImageUrl(raw);
    if (!upscaled) continue;
    const key = upscaled
      .replace(/^https?:\/\//i, '')
      .replace(/\?.*$/, '')
      .toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(upscaled);
    if (out.length >= maxCount) break;
  }
  return out;
}
