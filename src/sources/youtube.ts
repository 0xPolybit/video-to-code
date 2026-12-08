import { EngineError } from '../errors.js';
import type { SourceAdapter } from './types.js';

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
// shortcut: only the documented reasons; the error JSON shape is the standard Google one, not checked verbatim, verify with a live key
const QUOTA_REASONS = new Set(['quotaExceeded', 'rateLimitExceeded']);

/** Appended to every YouTube failure, so the developer can switch to a file they are allowed to share. */
export const LOCAL_OFFER = 'Use a local .mp4 or .webm copy instead.';

export interface YouTubeMetadata {
  title: string;
  description: string;
}

interface DataApiBody {
  items?: { snippet?: { title?: string; description?: string } }[];
  error?: { errors?: { reason?: string }[] };
}

/** Returns the 11-character ID of a public YouTube watch, shorts or youtu.be link, or null. */
export function parseYouTubeVideoId(input: string): string | null {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' || !YOUTUBE_HOSTS.has(url.hostname)) return null;
  let id: string | null = null;
  if (url.hostname === 'youtu.be') id = url.pathname.slice(1);
  else if (url.pathname === '/watch') id = url.searchParams.get('v');
  else if (url.pathname.startsWith('/shorts/')) id = url.pathname.slice('/shorts/'.length);
  return id && VIDEO_ID.test(id) ? id : null;
}

export const youtubeAdapter: SourceAdapter = async (input) => {
  const videoId = parseYouTubeVideoId(input);
  return videoId ? { kind: 'youtube', videoId, url: `https://www.youtube.com/watch?v=${videoId}` } : null;
};

/**
 * Reads the title and description with one YouTube Data API v3 videos.list call. The key travels in the query,
 * so no error message includes the URL.
 */
export async function fetchYouTubeMetadata(
  videoId: string,
  apiKey: string,
  fetchFn: typeof fetch = fetch,
): Promise<YouTubeMetadata> {
  const url = new URL('https://youtube.googleapis.com/youtube/v3/videos');
  url.searchParams.set('part', 'snippet');
  url.searchParams.set('id', videoId);
  url.searchParams.set('key', apiKey);
  let response: Response;
  try {
    response = await fetchFn(url, { signal: AbortSignal.timeout(10_000) });
  } catch {
    throw new EngineError('provider_error', `The YouTube Data API could not be reached. ${LOCAL_OFFER}`);
  }
  const body = (await response.json().catch(() => ({}))) as DataApiBody;
  if (!response.ok) {
    const limited = response.status === 429 || QUOTA_REASONS.has(body.error?.errors?.[0]?.reason ?? '');
    throw new EngineError(
      limited ? 'provider_limit' : 'provider_error',
      `YouTube Data API request failed (HTTP ${response.status}). ${LOCAL_OFFER}`,
    );
  }
  const snippet = body.items?.[0]?.snippet;
  if (!snippet) {
    throw new EngineError(
      'youtube_unavailable',
      `The YouTube video is private, removed or unavailable. ${LOCAL_OFFER}`,
    );
  }
  return { title: snippet.title ?? '', description: snippet.description ?? '' };
}
