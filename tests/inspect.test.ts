import { existsSync } from 'node:fs';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import type { VideoAnalyzer } from '../src/analysis/analyze.js';
import { inspectSegment } from '../src/analysis/inspect.js';
import type { ModelAnalysis } from '../src/analysis/schema.js';
import { EngineError } from '../src/errors.js';
import type { MediaBundle } from '../src/media/prepare.js';

const source = {
  kind: 'local' as const,
  path: 'C:/clips/demo.webm',
  fileName: 'demo.webm',
  mimeType: 'video/webm' as const,
};

/** A fake sampler. It makes a real temp directory, and two frames inside the requested range. */
function fakeSampler() {
  const created: string[] = [];
  const prepare = vi.fn(
    async (_path: string, start: number, end: number, duration: number, hasAudio: boolean): Promise<MediaBundle> => {
      const dir = await mkdtemp(path.join(os.tmpdir(), 'vtc-fake-segment-'));
      created.push(dir);
      return {
        dir,
        durationSeconds: duration,
        hasAudio,
        frames: [
          { id: 'f1', atSeconds: start, dense: true, data: 'AAAA' },
          { id: 'f2', atSeconds: start + 0.5, dense: true, data: 'AAAA' },
        ],
        audio: null,
        limitations: [`Sampled ${start} to ${end} s.`],
      };
    },
  );
  return { prepare, created };
}

function analysisCiting(startSeconds: number, endSeconds: number): ModelAnalysis {
  return {
    summary: 'A short segment.',
    transcript: [],
    references: [{ id: 'f1', kind: 'frame', atSeconds: 10, note: 'Start.' }],
    concepts: [
      {
        name: 'Segment',
        summary: 'Something happens in the range.',
        confidence: 'medium',
        evidence: [
          {
            sourceType: 'frames',
            label: 'visually_observed',
            timeRange: { startSeconds, endSeconds },
            refs: ['f1'],
            note: 'Inside the range.',
          },
        ],
      },
    ],
    openQuestions: [],
    limitations: [],
  };
}

async function codeOf(promise: Promise<unknown>): Promise<string> {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(EngineError);
  return (error as EngineError).code;
}

describe('inspectSegment', () => {
  it('analyzes only the requested range, and removes the sampled media afterwards', async () => {
    const { prepare, created } = fakeSampler();
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: false,
      analyze: vi.fn(async () => analysisCiting(10, 10.5)),
    };

    const result = await inspectSegment(
      analyzer,
      source,
      'goal',
      3600,
      { startSeconds: 10, endSeconds: 12 },
      false,
      prepare,
    );

    expect(prepare).toHaveBeenCalledWith(source.path, 10, 12, 3600, false);
    expect(result.timeRange).toEqual({ startSeconds: 10, endSeconds: 12 });
    expect(result.concepts[0]?.evidence[0]?.timeRange).toEqual({ startSeconds: 10, endSeconds: 10.5 });
    expect(created).toHaveLength(1);
    expect(created.every((dir) => !existsSync(dir))).toBe(true);
  });

  it('rejects a cited time that starts before the requested range', async () => {
    const { prepare, created } = fakeSampler();
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: false,
      analyze: vi.fn(async () => analysisCiting(9, 10.5)),
    };

    expect(
      await codeOf(inspectSegment(analyzer, source, null, 3600, { startSeconds: 10, endSeconds: 12 }, false, prepare)),
    ).toBe('invalid_output');
    expect(created.every((dir) => !existsSync(dir))).toBe(true);
  });

  it.each([
    [10, 80],
    [3590, 3700],
    [12, 10],
  ])('rejects the range %s to %s without sampling anything', async (startSeconds, endSeconds) => {
    const { prepare } = fakeSampler();
    const analyzer: VideoAnalyzer = { name: 'gemini', fetchesYouTubeMetadata: false, analyze: vi.fn() };

    expect(
      await codeOf(inspectSegment(analyzer, source, null, 3600, { startSeconds, endSeconds }, false, prepare)),
    ).toBe('invalid_range');
    expect(prepare).not.toHaveBeenCalled();
  });

  it('removes the sampled media even when the analyzer fails', async () => {
    const { prepare, created } = fakeSampler();
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: false,
      analyze: vi.fn(async () => {
        throw new Error('boom');
      }),
    };

    await expect(
      inspectSegment(analyzer, source, null, 3600, { startSeconds: 10, endSeconds: 12 }, false, prepare),
    ).rejects.toThrow('boom');
    expect(created.every((dir) => !existsSync(dir))).toBe(true);
  });
});
