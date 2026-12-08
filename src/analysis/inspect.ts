import { rm } from 'node:fs/promises';
import { EngineError } from '../errors.js';
import type { MediaBundle } from '../media/prepare.js';
import { MAX_SEGMENT_SECONDS, prepareSegment } from '../media/segment.js';
import type { VideoSource } from '../sources/index.js';
import { type VideoAnalyzer, verifyTimes } from './analyze.js';
import type { ModelAnalysis } from './schema.js';

export interface SegmentRange {
  startSeconds: number;
  endSeconds: number;
}

/** Re-samples one range of a local file at the dense step, and analyzes only that range. */
export async function inspectSegment(
  analyzer: VideoAnalyzer,
  source: Extract<VideoSource, { kind: 'local' }>,
  goal: string | null,
  durationSeconds: number,
  range: SegmentRange,
  hasAudio: boolean,
  prepare = prepareSegment,
): Promise<ModelAnalysis & { timeRange: SegmentRange }> {
  const { startSeconds, endSeconds } = range;
  const length = endSeconds - startSeconds;
  if (!(startSeconds >= 0 && length > 0 && endSeconds <= durationSeconds && length <= MAX_SEGMENT_SECONDS)) {
    throw new EngineError(
      'invalid_range',
      `The range must sit inside the ${durationSeconds.toFixed(1)} s video and be at most ${MAX_SEGMENT_SECONDS} s long.`,
    );
  }
  const media: MediaBundle = await prepare(source.path, startSeconds, endSeconds, durationSeconds, hasAudio);
  try {
    const analysis = await analyzer.analyze({ source, goal, media });
    verifyTimes(analysis, media, range);
    return { timeRange: range, ...analysis, limitations: [...media.limitations, ...analysis.limitations] };
  } finally {
    await rm(media.dir, { recursive: true, force: true });
  }
}
