import type { SourceAdapter } from './types.js';

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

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
