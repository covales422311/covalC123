export interface ParsedVideoSource {
  kind: 'youtube' | 'native';
  src: string;
}

/**
 * Safely parses a video URL into either a sanitized youtube-nocookie embed URL
 * or a direct MP4/WebM/local upload URL. Blocks javascript:/data: or unsafe schemes.
 */
export function parseSafeVideoSource(rawUrl?: string | null): ParsedVideoSource | null {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return null;

  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('/src/')) {
    return { kind: 'native', src: trimmed };
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return null;
    }

    const host = parsed.hostname.toLowerCase();
    let ytId = '';
    if (host.includes('youtu.be')) {
      ytId = parsed.pathname.replace(/^\//, '').split('/')[0] || '';
    } else if (host.includes('youtube.com') || host.includes('youtube-nocookie.com')) {
      if (parsed.pathname.startsWith('/embed/')) {
        ytId = parsed.pathname.split('/')[2] || '';
      } else if (parsed.pathname.startsWith('/shorts/')) {
        ytId = parsed.pathname.split('/')[2] || '';
      } else {
        ytId = parsed.searchParams.get('v') || '';
      }
    }

    if (ytId && /^[a-zA-Z0-9_-]{6,20}$/.test(ytId)) {
      return {
        kind: 'youtube',
        src: `https://www.youtube-nocookie.com/embed/${ytId}?autoplay=1&mute=1&loop=1&playlist=${ytId}&rel=0&modestbranding=1`,
      };
    }

    return { kind: 'native', src: parsed.toString() };
  } catch {
    return null;
  }
}
