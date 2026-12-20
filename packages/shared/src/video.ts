import { MAX_POST_VIDEO_URL_LENGTH } from "./constants";

export type VideoProvider = "youtube" | "vimeo";

export interface ParsedVideo {
  provider: VideoProvider;
  id: string;
  /** Privacy-enhanced embed URL built only from allowlisted provider hosts. */
  embedUrl: string;
  /** Canonical public watch URL stored in the database. */
  canonicalUrl: string;
}

const YOUTUBE_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/;
const VIMEO_ID_PATTERN = /^[0-9]{1,15}$/;
const VIMEO_HASH_PATTERN = /^[A-Za-z0-9]{1,64}$/;

const YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtube-nocookie.com",
]);

function youtubeVideoId(hostname: string, url: URL): string | null {
  const segments = url.pathname.split("/").filter(Boolean);

  if (hostname === "youtu.be") {
    const id = segments[0] ?? "";
    return YOUTUBE_ID_PATTERN.test(id) ? id : null;
  }

  if (!YOUTUBE_HOSTS.has(hostname)) return null;

  let id: string | null = null;
  if (segments[0] === "watch") {
    id = url.searchParams.get("v");
  } else if (
    segments[0] === "shorts" ||
    segments[0] === "embed" ||
    segments[0] === "live" ||
    segments[0] === "v"
  ) {
    id = segments[1] ?? null;
  }

  return id && YOUTUBE_ID_PATTERN.test(id) ? id : null;
}

function vimeoVideo(
  hostname: string,
  url: URL,
): { id: string; hash: string | null } | null {
  const segments = url.pathname.split("/").filter(Boolean);
  let id: string | null = null;
  let hash: string | null = null;

  if (hostname === "player.vimeo.com") {
    if (segments[0] !== "video") return null;
    id = segments[1] ?? null;
    hash = url.searchParams.get("h");
  } else if (hostname === "vimeo.com") {
    id = segments[0] ?? null;
    if (segments[1]) {
      hash = segments[1];
    } else {
      hash = url.searchParams.get("h");
    }
  } else {
    return null;
  }

  if (!id || !VIMEO_ID_PATTERN.test(id)) return null;
  if (hash && !VIMEO_HASH_PATTERN.test(hash)) return null;

  return { id, hash: hash || null };
}

/**
 * Parses YouTube and Vimeo links into normalized canonical/embed URLs.
 * Returns null for any unsupported, malformed or unsafe URL.
 */
export function parseVideoUrl(
  raw: string | null | undefined,
): ParsedVideo | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > MAX_POST_VIDEO_URL_LENGTH) return null;

  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return null;
  if (url.username || url.password) return null;

  const hostname = url.hostname.toLowerCase().replace(/^www\./, "");

  const youtubeId = youtubeVideoId(hostname, url);
  if (youtubeId) {
    return {
      provider: "youtube",
      id: youtubeId,
      embedUrl: `https://www.youtube-nocookie.com/embed/${youtubeId}`,
      canonicalUrl: `https://www.youtube.com/watch?v=${youtubeId}`,
    };
  }

  const vimeo = vimeoVideo(hostname, url);
  if (vimeo) {
    return {
      provider: "vimeo",
      id: vimeo.id,
      embedUrl: `https://player.vimeo.com/video/${vimeo.id}${
        vimeo.hash ? `?h=${encodeURIComponent(vimeo.hash)}` : ""
      }`,
      canonicalUrl: `https://vimeo.com/${vimeo.id}${
        vimeo.hash ? `/${vimeo.hash}` : ""
      }`,
    };
  }

  return null;
}
