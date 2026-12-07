import { stat } from 'node:fs/promises';
import path from 'node:path';
import { EngineError } from './errors.js';

export type VideoSource =
  | { kind: 'youtube'; videoId: string; url: string }
  | { kind: 'local'; path: string; fileName: string; mimeType: 'video/mp4' | 'video/webm' };

/** The Files API accepts up to 2 GB per file on the free tier. */
export const MAX_LOCAL_VIDEO_BYTES = 2 * 1024 ** 3;

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be']);
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;
const MIME_BY_EXTENSION: Record<string, 'video/mp4' | 'video/webm'> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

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

/** Classifies the developer's input as a YouTube link or a local file, and checks it before any upload. */
export async function resolveVideoSource(
  input: string,
  maxLocalBytes = MAX_LOCAL_VIDEO_BYTES,
): Promise<VideoSource> {
  const videoId = parseYouTubeVideoId(input);
  if (videoId) return { kind: 'youtube', videoId, url: `https://www.youtube.com/watch?v=${videoId}` };
  if (/^https?:\/\//i.test(input)) {
    throw new EngineError('invalid_source', 'Only public https YouTube links and local MP4/WebM files are supported.');
  }
  if (!path.isAbsolute(input)) {
    throw new EngineError('invalid_source', 'Local video paths must be absolute.');
  }
  const mimeType = MIME_BY_EXTENSION[path.extname(input).toLowerCase()];
  if (!mimeType) throw new EngineError('unsupported_format', 'Local videos must be .mp4 or .webm.');
  const info = await stat(input).catch(() => null);
  if (!info?.isFile()) throw new EngineError('file_not_found', 'Local video file was not found.');
  if (info.size > maxLocalBytes) {
    throw new EngineError('file_too_large', `Local video is larger than ${maxLocalBytes} bytes.`);
  }
  return { kind: 'local', path: input, fileName: path.basename(input), mimeType };
}
