import { rm } from 'node:fs/promises';
import { EngineError } from '../errors.js';
import { type MediaBundle, prepareLocalMedia } from '../media/prepare.js';
import { resolveVideoSource, type VideoSource } from '../sources/index.js';
import type { AnalysisResult, AnalyzeRequest, AnalyzerName, ModelAnalysis } from './schema.js';

/** Turns one resolved video, the goal and any sampled media into a model analysis. The mock reads no media. */
export interface VideoAnalyzer {
  readonly name: AnalyzerName;
  /** True when a YouTube link's title and description are fetched and sent to the model. */
  readonly fetchesYouTubeMetadata: boolean;
  analyze(input: { source: VideoSource; goal: string | null; media?: MediaBundle | null }): Promise<ModelAnalysis>;
}

// Title and description status is in inputs, since it depends on YOUTUBE_API_KEY.
const ENGINE_LIMITATION = 'Caption tracks were not fetched.';
const FRAME_TOLERANCE = 0.01;

/**
 * Frame references must match a sampled frame, and every cited time must fall inside `range`
 * (default: the whole video). YouTube links have no sampled frames, so nothing is checked for them.
 */
export function verifyTimes(
  analysis: ModelAnalysis,
  media: MediaBundle | null,
  range?: { startSeconds: number; endSeconds: number },
): void {
  if (!media) return;
  const bounds = range ?? { startSeconds: 0, endSeconds: media.durationSeconds };
  const sampled = new Map(media.frames.map((frame) => [frame.id, frame.atSeconds]));
  for (const reference of analysis.references) {
    if (reference.kind !== 'frame') continue;
    const at = sampled.get(reference.id);
    if (at === undefined || Math.abs(at - reference.atSeconds) > FRAME_TOLERANCE) {
      throw new EngineError('invalid_output', `Frame reference ${reference.id} does not match a sampled frame.`);
    }
  }
  const times = [
    ...analysis.transcript.map((segment) => segment.timeRange),
    ...analysis.references.map((reference) =>
      reference.kind === 'frame'
        ? { startSeconds: reference.atSeconds, endSeconds: reference.atSeconds }
        : reference.timeRange,
    ),
    ...analysis.concepts.flatMap((concept) =>
      concept.evidence.flatMap((item) => (item.timeRange ? [item.timeRange] : [])),
    ),
    ...analysis.openQuestions.flatMap((question) => (question.timeRange ? [question.timeRange] : [])),
  ];
  const outside = times.some(
    (time) =>
      time.startSeconds < bounds.startSeconds - FRAME_TOLERANCE ||
      time.endSeconds > bounds.endSeconds + FRAME_TOLERANCE,
  );
  if (outside) {
    throw new EngineError(
      'invalid_output',
      `The analysis cites a time outside ${bounds.startSeconds.toFixed(1)}-${bounds.endSeconds.toFixed(1)} s.`,
    );
  }
}

/** Validates the input, samples local media, runs the analyzer, and returns the result with source and inputs filled in. */
export async function analyzeVideo(
  analyzer: VideoAnalyzer,
  request: AnalyzeRequest,
  prepare = prepareLocalMedia,
): Promise<AnalysisResult> {
  const source = await resolveVideoSource(request.video);
  const goal = request.goal?.trim() || null;
  const media = source.kind === 'local' ? await prepare(source.path) : null;
  try {
    const analysis = await analyzer.analyze({ source, goal, media });
    verifyTimes(analysis, media);
    const read = analyzer.name === 'gemini' ? 'sent_to_model' : 'not_fetched';
    const metadata = source.kind === 'youtube' && analyzer.fetchesYouTubeMetadata ? 'sent_to_model' : 'not_fetched';
    return {
      analyzer: analyzer.name,
      source:
        source.kind === 'youtube'
          ? { kind: 'youtube', id: source.videoId, url: source.url, mimeType: null, durationSeconds: null }
          : {
              kind: 'local',
              id: source.fileName,
              url: null,
              mimeType: source.mimeType,
              durationSeconds: media?.durationSeconds ?? null,
            },
      goal,
      inputs: {
        frames: read,
        speech: media && !media.hasAudio ? 'unavailable' : read,
        captions: 'not_fetched',
        title: metadata,
        description: metadata,
      },
      ...analysis,
      limitations: [ENGINE_LIMITATION, ...(media?.limitations ?? []), ...analysis.limitations],
    };
  } finally {
    if (media) await rm(media.dir, { recursive: true, force: true });
  }
}
