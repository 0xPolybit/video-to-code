import type { AnalysisResult, AnalyzeRequest, ModelAnalysis } from './schema.js';
import { resolveVideoSource, type VideoSource } from './source.js';

/** Sends one resolved video and the analysis goal to a media model. Implemented in gemini.ts. */
export interface VideoAnalyzer {
  analyze(input: { source: VideoSource; goal: string | null }): Promise<ModelAnalysis>;
}

const ENGINE_LIMITATION =
  'Title, description and caption tracks were not fetched, so the analysis uses only the video frames and audio.';

/** Validates the input, runs the media model, and returns the result with source and coverage filled in. */
export async function analyzeVideo(analyzer: VideoAnalyzer, request: AnalyzeRequest): Promise<AnalysisResult> {
  const source = await resolveVideoSource(request.video);
  const goal = request.goal?.trim() || null;
  const analysis = await analyzer.analyze({ source, goal });
  return {
    source:
      source.kind === 'youtube'
        ? { kind: 'youtube', id: source.videoId }
        : { kind: 'local', id: source.fileName },
    goal,
    coverage: {
      frames: 'sent_to_model',
      speech: 'sent_to_model',
      title: 'not_fetched',
      description: 'not_fetched',
      captions: 'not_fetched',
    },
    summary: analysis.summary,
    concepts: analysis.concepts,
    limitations: [ENGINE_LIMITATION, ...analysis.limitations],
  };
}
