import { resolveVideoSource, type VideoSource } from '../sources/index.js';
import type { AnalysisResult, AnalyzeRequest, AnalyzerName, ModelAnalysis } from './schema.js';

/** Turns one resolved video and the goal into a model analysis. The mock reads no media. */
export interface VideoAnalyzer {
  readonly name: AnalyzerName;
  analyze(input: { source: VideoSource; goal: string | null }): Promise<ModelAnalysis>;
}

const ENGINE_LIMITATION = 'Title, description and caption tracks were not fetched.';

/** Validates the input, runs the analyzer, and returns the result with source and inputs filled in. */
export async function analyzeVideo(analyzer: VideoAnalyzer, request: AnalyzeRequest): Promise<AnalysisResult> {
  const source = await resolveVideoSource(request.video);
  const goal = request.goal?.trim() || null;
  const analysis = await analyzer.analyze({ source, goal });
  const media = analyzer.name === 'gemini' ? 'sent_to_model' : 'not_fetched';
  return {
    analyzer: analyzer.name,
    source:
      source.kind === 'youtube'
        ? { kind: 'youtube', id: source.videoId, url: source.url, mimeType: null, durationSeconds: null }
        : { kind: 'local', id: source.fileName, url: null, mimeType: source.mimeType, durationSeconds: null },
    goal,
    inputs: { frames: media, speech: media, captions: 'not_fetched', title: 'not_fetched', description: 'not_fetched' },
    ...analysis,
    limitations: [ENGINE_LIMITATION, ...analysis.limitations],
  };
}
