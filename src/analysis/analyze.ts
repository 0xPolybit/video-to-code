import { resolveVideoSource, type VideoSource } from '../sources/index.js';
import type { AnalysisResult, AnalyzeRequest, AnalyzerName, ModelAnalysis } from './schema.js';

/** Turns one resolved video and the goal into a model analysis. The mock reads no media. */
export interface VideoAnalyzer {
  readonly name: AnalyzerName;
  analyze(input: { source: VideoSource; goal: string | null }): Promise<ModelAnalysis>;
}

const ENGINE_LIMITATION = 'Title, description and caption tracks were not fetched.';

/** Validates the input, runs the analyzer, and returns the result with source and coverage filled in. */
export async function analyzeVideo(analyzer: VideoAnalyzer, request: AnalyzeRequest): Promise<AnalysisResult> {
  const source = await resolveVideoSource(request.video);
  const goal = request.goal?.trim() || null;
  const analysis = await analyzer.analyze({ source, goal });
  const mediaCoverage = analyzer.name === 'gemini' ? 'sent_to_model' : 'not_fetched';
  return {
    analyzer: analyzer.name,
    source:
      source.kind === 'youtube' ? { kind: 'youtube', id: source.videoId } : { kind: 'local', id: source.fileName },
    goal,
    coverage: {
      frames: mediaCoverage,
      speech: mediaCoverage,
      title: 'not_fetched',
      description: 'not_fetched',
      captions: 'not_fetched',
    },
    summary: analysis.summary,
    concepts: analysis.concepts,
    limitations: [ENGINE_LIMITATION, ...analysis.limitations],
  };
}
