import { describe, expect, it, vi } from 'vitest';
import { analyzeVideo, type VideoAnalyzer } from '../src/analysis/analyze.js';
import { mockAnalyzer } from '../src/analysis/mock.js';
import { AnalysisResultSchema, type ModelAnalysis } from '../src/analysis/schema.js';
import { EngineError } from '../src/errors.js';

const VIDEO_URL = 'https://youtu.be/aBcDeFgHiJk';

const modelAnalysis: ModelAnalysis = {
  summary: 'A search box that waits for typing to pause before querying.',
  transcript: [],
  references: [{ id: 'c1', kind: 'clip', timeRange: { startSeconds: 12, endSeconds: 30 }, note: 'Results update.' }],
  concepts: [
    {
      name: 'Debounced search',
      summary: 'Delays the query until typing pauses.',
      confidence: 'high',
      evidence: [
        {
          sourceType: 'frames',
          label: 'visually_observed',
          timeRange: { startSeconds: 12, endSeconds: 30 },
          refs: ['c1'],
          note: 'Results update only after a pause.',
        },
      ],
    },
  ],
  openQuestions: [],
  limitations: ['Audio is unclear between 02:00 and 02:10.'],
};

describe('analyzeVideo', () => {
  it('passes the resolved source and trimmed goal to the analyzer and fills in source and inputs', async () => {
    const analyzer: VideoAnalyzer = { name: 'gemini', analyze: vi.fn(async () => modelAnalysis) };

    const result = await analyzeVideo(analyzer, { video: VIDEO_URL, goal: '  debounce  ' });

    expect(analyzer.analyze).toHaveBeenCalledWith({
      source: { kind: 'youtube', videoId: 'aBcDeFgHiJk', url: 'https://www.youtube.com/watch?v=aBcDeFgHiJk' },
      goal: 'debounce',
    });
    expect(result.source).toEqual({
      kind: 'youtube',
      id: 'aBcDeFgHiJk',
      url: 'https://www.youtube.com/watch?v=aBcDeFgHiJk',
      mimeType: null,
      durationSeconds: null,
    });
    expect(result.goal).toBe('debounce');
    expect(result.inputs).toEqual({
      frames: 'sent_to_model',
      speech: 'sent_to_model',
      captions: 'not_fetched',
      title: 'not_fetched',
      description: 'not_fetched',
    });
    expect(result.concepts).toEqual(modelAnalysis.concepts);
    expect(result.references).toEqual(modelAnalysis.references);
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
    expect(result.inputs.frames).toBe('not_fetched');
    expect(result.inputs.speech).toBe('not_fetched');
    expect(AnalysisResultSchema.safeParse(result).success).toBe(true);
  });
});
