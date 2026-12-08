import { stat } from 'node:fs/promises';
import path from 'node:path';
import { EngineError } from '../errors.js';
import type { SourceAdapter } from './types.js';

// shortcut: 1 GB cap on local files, raise with long-video analysis once FFmpeg timing is measured
export const MAX_LOCAL_VIDEO_BYTES = 1024 ** 3;

const MIME_BY_EXTENSION: Record<string, 'video/mp4' | 'video/webm'> = {
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

/** Accepts an absolute path to an existing .mp4 or .webm file within the size limit. */
export const localFileAdapter: SourceAdapter = async (input, maxLocalBytes) => {
  if (/^https?:\/\//i.test(input)) return null;
  if (!path.isAbsolute(input)) throw new EngineError('invalid_source', 'Local video paths must be absolute.');
  const mimeType = MIME_BY_EXTENSION[path.extname(input).toLowerCase()];
  if (!mimeType) throw new EngineError('unsupported_format', 'Local videos must be .mp4 or .webm.');
  const info = await stat(input).catch(() => null);
  if (!info?.isFile()) throw new EngineError('file_not_found', 'Local video file was not found.');
  if (info.size > maxLocalBytes) {
    throw new EngineError('file_too_large', `Local video is larger than ${maxLocalBytes} bytes.`);
  }
  return { kind: 'local', path: input, fileName: path.basename(input), mimeType };
};
