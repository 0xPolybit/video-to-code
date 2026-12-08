import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { VideoAnalyzer } from '../src/analysis/analyze.js';
import type { ModelAnalysis } from '../src/analysis/schema.js';
import type { MediaBundle } from '../src/media/prepare.js';
import { analysisIdOf, connectClient, textOf } from './mcp-helpers.js';

const exec = promisify(execFile);

/** Cites the first frame it was given, so a test can see which frames reached the model. */
const citingAnalyzer: VideoAnalyzer = {
  name: 'gemini',
  fetchesYouTubeMetadata: false,
  analyze: vi.fn(async ({ media }: { media?: MediaBundle | null }): Promise<ModelAnalysis> => {
    const frame = media?.frames[0];
    return {
      summary: 'A clip of a blue frame.',
      transcript: [],
      references: frame ? [{ id: frame.id, kind: 'frame', atSeconds: frame.atSeconds, note: 'Blue.' }] : [],
      concepts: [
        {
          name: 'Blue frame',
          summary: 'The clip shows a blue frame.',
          confidence: 'low',
          evidence: [
            {
              sourceType: 'frames',
              label: 'visually_observed',
              timeRange: { startSeconds: frame?.atSeconds ?? 0, endSeconds: frame?.atSeconds ?? 0 },
              refs: frame ? [frame.id] : [],
              note: 'Blue.',
            },
          ],
        },
      ],
      openQuestions: [],
      limitations: [],
    };
  }),
};

const ffmpegInstalled = await exec('ffmpeg', ['-version']).then(
  () => true,
  () => false,
);

describe.skipIf(!ffmpegInstalled)('local videos through the MCP tools', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'vtc-mcp-'));
  const clip = path.join(dir, 'blue.webm');

  beforeAll(async () => {
    await exec('ffmpeg', [
      '-v',
      'error',
      '-y',
      '-f',
      'lavfi',
      '-i',
      'color=c=blue:size=320x240:rate=10:duration=4',
      '-an',
      '-c:v',
      'libvpx',
      '-b:v',
      '200k',
      clip,
    ]);
  });

  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('inspect_segment re-samples the requested range and cites frames inside it', async () => {
    const { client, close } = await connectClient(citingAnalyzer);
    try {
      const analysis = await client.callTool({ name: 'analyze_video', arguments: { video: clip } });
      const result = await client.callTool({
        name: 'inspect_segment',
        arguments: { analysisId: analysisIdOf(analysis), startSeconds: 1, endSeconds: 2 },
      });

      expect(result.isError).toBeFalsy();
      const detail = result.structuredContent as {
        timeRange: { startSeconds: number; endSeconds: number };
        references: { atSeconds: number }[];
      };
      expect(detail.timeRange).toEqual({ startSeconds: 1, endSeconds: 2 });
      expect(detail.references.length).toBeGreaterThan(0);
      expect(detail.references.every((reference) => reference.atSeconds >= 1 && reference.atSeconds <= 2)).toBe(true);
    } finally {
      await close();
    }
  });

  it('inspect_segment rejects a range outside the video, or one that ends before it starts', async () => {
    const { client, close } = await connectClient(citingAnalyzer);
    try {
      const analysis = await client.callTool({ name: 'analyze_video', arguments: { video: clip } });
      const analysisId = analysisIdOf(analysis);
      const past = await client.callTool({
        name: 'inspect_segment',
        arguments: { analysisId, startSeconds: 0, endSeconds: 10 },
      });
      const reversed = await client.callTool({
        name: 'inspect_segment',
        arguments: { analysisId, startSeconds: 2, endSeconds: 1 },
      });

      expect(textOf(past)).toMatch(/^invalid_range: /);
      expect(textOf(reversed)).toMatch(/^invalid_range: /);
    } finally {
      await close();
    }
  });

  it('both tools remove their temporary media', async () => {
    const scratch = mkdtempSync(path.join(os.tmpdir(), 'vtc-scratch-'));
    const saved = { TMPDIR: process.env.TMPDIR, TEMP: process.env.TEMP, TMP: process.env.TMP };
    process.env.TMPDIR = scratch;
    process.env.TEMP = scratch;
    process.env.TMP = scratch;
    const { client, close } = await connectClient(citingAnalyzer);
    try {
      const analysis = await client.callTool({ name: 'analyze_video', arguments: { video: clip } });
      await client.callTool({
        name: 'inspect_segment',
        arguments: { analysisId: analysisIdOf(analysis), startSeconds: 1, endSeconds: 2 },
      });

      expect(readdirSync(scratch)).toEqual([]);
    } finally {
      await close();
      for (const [key, value] of Object.entries(saved)) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
      rmSync(scratch, { recursive: true, force: true });
      expect(existsSync(scratch)).toBe(false);
    }
  });
});
