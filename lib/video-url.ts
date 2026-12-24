export interface ParsedVideoEmbed {
  type: 'iframe' | 'video';
  src: string;
}

/**
 * Turn an admin-entered video link into a safe absolute http(s) URL.
 * Bare domains (e.g. youtube.com/watch?v=...) are treated as https links.
 */
export function normalizeVideoUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(trimmed)
    ? trimmed
    : `https://${trimmed.replace(/^\/+/, '')}`;
  const url = new URL(candidate);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new Error('Video link must start with http:// or https://.');
  }
  return url.toString();
}

export function isValidVideoUrl(raw: string): boolean {
  if (!raw.trim()) return true;
  try {
    normalizeVideoUrl(raw);
    return true;
  } catch {
    return false;
  }
}

/** Build the storefront walkthrough player source from a video URL. */
export function parseVideoEmbed(raw: string): ParsedVideoEmbed | null {
  if (!raw.trim()) return null;
  let url: URL;
  try {
    url = new URL(normalizeVideoUrl(raw));
  } catch {
    return null;
  }

  const host = url.hostname.replace(/^www\./i, '').toLowerCase();

  if (host === 'youtu.be') {
    const id = url.pathname.split('/').filter(Boolean)[0];
    if (id && /^[A-Za-z0-9_-]{6,}$/.test(id)) {
      return {
        type: 'iframe',
        src: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&playsinline=1&rel=0`,
      };
    }
  }

  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const pathParts = url.pathname.split('/').filter(Boolean);
    const id =
      url.searchParams.get('v') ||
      (pathParts[0] === 'embed' || pathParts[0] === 'shorts' || pathParts[0] === 'live'
        ? pathParts[1]
        : null);
    if (id && /^[A-Za-z0-9_-]{6,}$/.test(id)) {
      return {
        type: 'iframe',
        src: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&playsinline=1&rel=0`,
      };
    }
  }

  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const match = url.pathname.match(/(?:^|\/)(?:video\/)?(\d+)(?:\/|$)/);
    if (match) {
      return {
        type: 'iframe',
        src: `https://player.vimeo.com/video/${match[1]}?autoplay=1&muted=1&loop=1&playsinline=1`,
      };
    }
  }

  return { type: 'video', src: url.toString() };
}
