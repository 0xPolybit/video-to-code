import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { analyzeVideo, type VideoAnalyzer } from '../src/analysis/analyze.js';
import { mockAnalyzer } from '../src/analysis/mock.js';
import { AnalysisResultSchema, type ModelAnalysis } from '../src/analysis/schema.js';
import { EngineError } from '../src/errors.js';
import type { MediaBundle } from '../src/media/prepare.js';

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
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: false,
      analyze: vi.fn(async () => modelAnalysis),
    };

    const result = await analyzeVideo(analyzer, { video: VIDEO_URL, goal: '  debounce  ' });

    expect(analyzer.analyze).toHaveBeenCalledWith({
      source: { kind: 'youtube', videoId: 'aBcDeFgHiJk', url: 'https://www.youtube.com/watch?v=aBcDeFgHiJk' },
      goal: 'debounce',
      media: null,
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
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: false,
      analyze: vi.fn(async () => modelAnalysis),
    };

    const result = await analyzeVideo(analyzer, { video: VIDEO_URL });

    expect(result.goal).toBeNull();
    expect(result.limitations[0]).toBe('Caption tracks were not fetched.');
    expect(result.limitations.at(-1)).toBe('Audio is unclear between 02:00 and 02:10.');
  });

  it('does not call title or description unfetched when the analyzer sent them', async () => {
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: true,
      analyze: vi.fn(async () => modelAnalysis),
    };

    const result = await analyzeVideo(analyzer, { video: VIDEO_URL });

    expect(result.inputs.title).toBe('sent_to_model');
    expect(result.limitations.some((line) => /title|description/i.test(line))).toBe(false);
  });

  it('rejects an invalid source without calling the analyzer', async () => {
    const analyzer: VideoAnalyzer = { name: 'gemini', fetchesYouTubeMetadata: false, analyze: vi.fn() };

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

describe('title and description inputs', () => {
  it('reports YouTube metadata as sent when the analyzer fetches it', async () => {
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: true,
      analyze: vi.fn(async () => modelAnalysis),
    };

    const result = await analyzeVideo(analyzer, { video: VIDEO_URL });

    expect(result.inputs).toMatchObject({ title: 'sent_to_model', description: 'sent_to_model' });
  });

  it('reports YouTube metadata as not fetched when no YouTube key is configured', async () => {
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: false,
      analyze: vi.fn(async () => modelAnalysis),
    };

    const result = await analyzeVideo(analyzer, { video: VIDEO_URL });

    expect(result.inputs).toMatchObject({ title: 'not_fetched', description: 'not_fetched' });
  });
});

describe('analyzeVideo with sampled local media', () => {
  type Concept = ModelAnalysis['concepts'][number];
  type Evidence = Concept['evidence'][number];

  const frameEvidence: Evidence = {
    sourceType: 'frames',
    label: 'visually_observed',
    timeRange: { startSeconds: 0, endSeconds: 2 },
    refs: ['f1'],
    note: 'The button is idle at the start.',
  };
  const concept: Concept = {
    name: 'Button press',
    summary: 'The button changes state.',
    confidence: 'medium',
    evidence: [frameEvidence],
  };
  const sampled: ModelAnalysis = {
    summary: 'A silent clip of a button press.',
    transcript: [],
    references: [{ id: 'f1', kind: 'frame', atSeconds: 0, note: 'The button is idle.' }],
    concepts: [concept],
    openQuestions: [],
    limitations: [],
  };

  /** A local file for the source check, and a fake sampling result that points at a temp directory. */
  async function setup(overrides: Partial<MediaBundle> = {}) {
    const clipDir = await mkdtemp(path.join(os.tmpdir(), 'vtc-clip-'));
    const clip = path.join(clipDir, 'clip.webm');
    await writeFile(clip, 'checked by name and size only; FFmpeg is faked here');
    const dir = await mkdtemp(path.join(os.tmpdir(), 'vtc-media-'));
    const media: MediaBundle = {
      dir,
      durationSeconds: 4,
      hasAudio: false,
      frames: [{ id: 'f1', atSeconds: 0, dense: false, data: 'AAAA' }],
      audio: null,
      limitations: ['Frames were sampled every 1.0 s across 4.0 s of video.'],
      ...overrides,
    };
    const cleanup = () => rm(clipDir, { recursive: true, force: true });
    return { clip, media, cleanup };
  }

  it('reports the duration, marks missing audio as unavailable, and keeps the sampling limits', async () => {
    const { clip, media, cleanup } = await setup();
    try {
      const analyzer: VideoAnalyzer = {
        name: 'gemini',
        fetchesYouTubeMetadata: false,
        analyze: vi.fn(async () => sampled),
      };

      const result = await analyzeVideo(analyzer, { video: clip }, async () => media);

      expect(analyzer.analyze).toHaveBeenCalledWith(expect.objectContaining({ media }));
      expect(result.source.durationSeconds).toBe(4);
      expect(result.inputs).toMatchObject({ frames: 'sent_to_model', speech: 'unavailable' });
      expect(result.limitations).toContain('Frames were sampled every 1.0 s across 4.0 s of video.');
      expect(AnalysisResultSchema.safeParse(result).success).toBe(true);
      expect(existsSync(media.dir)).toBe(false);
    } finally {
      await cleanup();
    }
  });

  it('rejects a frame reference that names no sampled frame', async () => {
    const { clip, media, cleanup } = await setup();
    try {
      const wrong: ModelAnalysis = {
        ...sampled,
        references: [{ id: 'f9', kind: 'frame', atSeconds: 0, note: 'Made up.' }],
        concepts: [{ ...concept, evidence: [{ ...frameEvidence, refs: ['f9'] }] }],
      };
      const analyzer: VideoAnalyzer = {
        name: 'gemini',
        fetchesYouTubeMetadata: false,
        analyze: vi.fn(async () => wrong),
      };

      const error = await analyzeVideo(analyzer, { video: clip }, async () => media).catch((c: unknown) => c);

      expect((error as EngineError).code).toBe('invalid_output');
      expect((error as EngineError).message).toContain('f9');
    } finally {
      await cleanup();
    }
  });

  it('rejects a frame reference whose time differs from the sampled frame', async () => {
    const { clip, media, cleanup } = await setup();
    try {
      const wrong: ModelAnalysis = {
        ...sampled,
        references: [{ id: 'f1', kind: 'frame', atSeconds: 1, note: 'Late.' }],
      };
      const analyzer: VideoAnalyzer = {
        name: 'gemini',
        fetchesYouTubeMetadata: false,
        analyze: vi.fn(async () => wrong),
      };

      const error = await analyzeVideo(analyzer, { video: clip }, async () => media).catch((c: unknown) => c);

      expect((error as EngineError).code).toBe('invalid_output');
    } finally {
      await cleanup();
    }
  });

  it('rejects a time past the end of the video, and still removes the media', async () => {
    const { clip, media, cleanup } = await setup();
    try {
      const late: ModelAnalysis = {
        ...sampled,
        concepts: [{ ...concept, evidence: [{ ...frameEvidence, timeRange: { startSeconds: 3, endSeconds: 9 } }] }],
      };
      const analyzer: VideoAnalyzer = {
        name: 'gemini',
        fetchesYouTubeMetadata: false,
        analyze: vi.fn(async () => late),
      };

      const error = await analyzeVideo(analyzer, { video: clip }, async () => media).catch((c: unknown) => c);

      expect((error as EngineError).code).toBe('invalid_output');
      expect(existsSync(media.dir)).toBe(false);
    } finally {
      await cleanup();
    }
  });

  it('removes the sampled media even when the analyzer fails', async () => {
    const { clip, media, cleanup } = await setup();
    try {
      const analyzer: VideoAnalyzer = {
        name: 'gemini',
        fetchesYouTubeMetadata: false,
        analyze: vi.fn(async () => {
          throw new Error('boom');
        }),
      };

      await expect(analyzeVideo(analyzer, { video: clip }, async () => media)).rejects.toThrow('boom');
      expect(existsSync(media.dir)).toBe(false);
    } finally {
      await cleanup();
    }
  });
});
