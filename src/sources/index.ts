import { EngineError } from '../errors.js';
import { localFileAdapter, MAX_LOCAL_VIDEO_BYTES } from './local.js';
import type { SourceAdapter, VideoSource } from './types.js';
import { youtubeAdapter } from './youtube.js';

export { MAX_LOCAL_VIDEO_BYTES } from './local.js';
export type { VideoSource } from './types.js';
export { parseYouTubeVideoId } from './youtube.js';

/** Add a new source adapter here. The first adapter that accepts an input wins. */
const ADAPTERS: SourceAdapter[] = [youtubeAdapter, localFileAdapter];

export async function resolveVideoSource(input: string, maxLocalBytes = MAX_LOCAL_VIDEO_BYTES): Promise<VideoSource> {
  for (const adapter of ADAPTERS) {
    const source = await adapter(input, maxLocalBytes);
    if (source) return source;
  }
  throw new EngineError('invalid_source', 'Only public https YouTube links and local MP4/WebM files are supported.');
}
