import { describe, expect, it, vi } from 'vitest';
import { analyzeVideo, type VideoAnalyzer } from '../src/analysis/analyze.js';
import { mockAnalyzer } from '../src/analysis/mock.js';
import { AnalysisResultSchema, type ModelAnalysis } from '../src/analysis/schema.js';
import { EngineError } from '../src/errors.js';

const VIDEO_URL = 'https://youtu.be/aBcDeFgHiJk';

const modelAnalysis: ModelAnalysis = {
  summary: 'A search box that waits for typing to pause before querying.',
  concepts: [
    {
      name: 'Debounced search',
      summary: 'Delays the query until typing pauses.',
      confidence: 'high',
      evidence: [{ basis: 'shows', timestamp: '00:12-00:30', note: 'Results update only after a pause.' }],
    },
  ],
  limitations: ['Audio is unclear between 02:00 and 02:10.'],
};

describe('analyzeVideo', () => {
  it('passes the resolved source and trimmed goal to the analyzer and fills in source and coverage', async () => {
    const analyzer: VideoAnalyzer = { name: 'gemini', analyze: vi.fn(async () => modelAnalysis) };

    const result = await analyzeVideo(analyzer, { video: VIDEO_URL, goal: '  debounce  ' });

    expect(analyzer.analyze).toHaveBeenCalledWith({
      source: { kind: 'youtube', videoId: 'aBcDeFgHiJk', url: 'https://www.youtube.com/watch?v=aBcDeFgHiJk' },
      goal: 'debounce',
    });
    expect(result.source).toEqual({ kind: 'youtube', id: 'aBcDeFgHiJk' });
    expect(result.goal).toBe('debounce');
    expect(result.coverage).toEqual({
      frames: 'sent_to_model',
      speech: 'sent_to_model',
      title: 'not_fetched',
      description: 'not_fetched',
      captions: 'not_fetched',
    });
    expect(result.concepts).toEqual(modelAnalysis.concepts);
  });

  it('keeps the engine limitation first and appends the model limitations', async () => {
    const analyzer: VideoAnalyzer = { name: 'gemini', analyze: vi.fn(async () => modelAnalysis) };

    const result = await analyzeVideo(analyzer, { video: VIDEO_URL });

    expect(result.goal).toBeNull();
    expect(result.limitations[0]).toMatch(/Title, description and caption tracks were not fetched/);
    expect(result.limitations.at(-1)).toBe('Audio is unclear between 02:00 and 02:10.');
  });

  it('rejects an invalid source without calling the analyzer', async () => {
    const analyzer: VideoAnalyzer = { name: 'gemini', analyze: vi.fn() };

    const error = await analyzeVideo(analyzer, { video: 'https://vimeo.com/1' }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EngineError);
    expect(analyzer.analyze).not.toHaveBeenCalled();
  });

  it('marks mock output as not read from media and keeps it schema-valid', async () => {
    const result = await analyzeVideo(mockAnalyzer, { video: VIDEO_URL });

    expect(result.analyzer).toBe('mock');
    expect(result.coverage.frames).toBe('not_fetched');
    expect(result.coverage.speech).toBe('not_fetched');
    expect(AnalysisResultSchema.safeParse(result).success).toBe(true);
  });
});
