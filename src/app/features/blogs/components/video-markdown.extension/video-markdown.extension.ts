import type { MarkedExtension, Tokens, TokenizerAndRendererExtension } from 'marked';

const TOKEN_NAME = 'blog-video';
const VIDEO_SYNTAX = /^::video\[([^\]\r\n]+)\]/;
const VIDEO_ID = /^[\w-]{6,}$/;
const VIMEO_ID = /^\d+$/;

interface VideoToken extends Tokens.Generic {
  href: string;
}

function isVideoToken(token: Tokens.Generic): token is VideoToken {
  const href: unknown = Object.getOwnPropertyDescriptor(token, 'href')?.value;
  return token.type === TOKEN_NAME && typeof href === 'string';
}

function escapeAttribute(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

function getBrowserOrigin(): string | null {
  return typeof globalThis.location !== 'undefined' ? globalThis.location.origin : null;
}

function getDefaultOwnedOrigins(): string[] {
  const origin = getBrowserOrigin();
  return origin ? [origin] : [];
}

function parseHttpUrl(value: string, baseOrigin = getBrowserOrigin() ?? 'https://app.invalid'): URL | null {
  try {
    const url = new URL(value, baseOrigin);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url : null;
  } catch (error) {
    if (error instanceof TypeError) return null;
    throw error;
  }
}

export interface BlogVideoEmbed {
  src: string;
  provider: string;
}

function getEmbedUrl(url: URL): BlogVideoEmbed | null {
  const host = url.hostname.toLowerCase();
  if (['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtube-nocookie.com', 'www.youtube-nocookie.com', 'youtu.be'].includes(host)) {
    const segments = url.pathname.split('/').filter(Boolean);
    let id = host === 'youtu.be' ? segments[0] : url.searchParams.get('v');
    if (!id) {
      const markerIndex = segments.findIndex(segment =>
        ['embed', 'shorts', 'live'].includes(segment),
      );
      if (markerIndex >= 0) id = segments[markerIndex + 1];
    }
    if (!id || !VIDEO_ID.test(id)) return null;
    return { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}`, provider: 'YouTube' };
  }

  if (['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'].includes(host)) {
    const segments = url.pathname.split('/').filter(Boolean);
    const id = host === 'player.vimeo.com' ? segments[1] : segments[0];
    if (!id || !VIMEO_ID.test(id)) return null;
    return { src: `https://player.vimeo.com/video/${id}`, provider: 'Vimeo' };
  }

  return null;
}

export function getAllowedBlogVideoEmbed(source: string): BlogVideoEmbed | null {
  const url = parseHttpUrl(source);
  if (!url) return null;
  const embed = getEmbedUrl(url);
  return embed?.src === url.href ? embed : null;
}

export function renderBlogVideo(
  source: string,
  ownedOrigins: readonly string[] = getDefaultOwnedOrigins(),
): string {
  const url = parseHttpUrl(source, getBrowserOrigin() ?? ownedOrigins[0] ?? 'https://app.invalid');
  if (!url) return '<span>Enlace de video no válido</span>';

  const embed = getEmbedUrl(url);
  if (embed) {
    return `<iframe class="blog-video-embed" src="${embed.src}" title="Video de ${embed.provider}" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>`;
  }

  const isOwned = ownedOrigins.includes(url.origin);
  const extension = url.pathname.toLowerCase().split('.').pop();
  if (isOwned && (extension === 'mp4' || extension === 'webm')) {
    const contentType = extension === 'mp4' ? 'video/mp4' : 'video/webm';
    return `<video class="blog-video" controls preload="metadata" playsinline><source src="${escapeAttribute(url.href)}" type="${contentType}">Tu navegador no puede reproducir este video.</video>`;
  }

  return `<a href="${escapeAttribute(url.href)}" target="_blank" rel="noopener noreferrer">Abrir video</a>`;
}

export function createBlogVideoMarkedExtension(
  ownedOrigins: readonly string[] = getDefaultOwnedOrigins(),
): MarkedExtension {
  const videoSyntaxExtension: TokenizerAndRendererExtension = {
    name: TOKEN_NAME,
    level: 'inline',
    start(source) {
      const index = source.indexOf('::video[');
      return index === -1 ? undefined : index;
    },
    tokenizer(source) {
      const match = VIDEO_SYNTAX.exec(source);
      if (!match) return undefined;
      return { type: TOKEN_NAME, raw: match[0], href: match[1] };
    },
    renderer(token) {
      if (!isVideoToken(token)) return false;
      return renderBlogVideo(token.href, ownedOrigins);
    },
  };

  return { extensions: [videoSyntaxExtension] };
}

export const blogVideoMarkedExtension = createBlogVideoMarkedExtension();
