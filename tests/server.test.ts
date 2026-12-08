import { describe, expect, it, vi } from 'vitest';
import type { VideoAnalyzer } from '../src/analysis/analyze.js';
import type { ModelAnalysis } from '../src/analysis/schema.js';
import { analysisIdOf, connectClient, textOf } from './mcp-helpers.js';

const YOUTUBE_ID = 'aBcDeFgHiJk';
const YOUTUBE = `https://youtu.be/${YOUTUBE_ID}`;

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
  limitations: [],
};

function youtubeAnalyzer(): VideoAnalyzer {
  return { name: 'gemini', fetchesYouTubeMetadata: false, analyze: vi.fn(async () => modelAnalysis) };
}

describe('video-to-code MCP tools, through an MCP client', () => {
  it('exposes analyze_video and inspect_segment, both read-only', async () => {
    const { client, close } = await connectClient(youtubeAnalyzer());
    try {
      const { tools } = await client.listTools();

      expect(tools.map((tool) => tool.name).sort()).toEqual(['analyze_video', 'inspect_segment']);
      for (const tool of tools) expect(tool.annotations?.readOnlyHint).toBe(true);
      expect(tools.find((tool) => tool.name === 'analyze_video')?.inputSchema.required).toEqual(['video']);
      expect(tools.find((tool) => tool.name === 'inspect_segment')?.inputSchema.required).toEqual([
        'analysisId',
        'startSeconds',
        'endSeconds',
      ]);
    } finally {
      await close();
    }
  });

  it('analyze_video returns an analysisId and a brief, as structured content and as JSON text', async () => {
    const { client, close } = await connectClient(youtubeAnalyzer());
    try {
      const result = await client.callTool({ name: 'analyze_video', arguments: { video: YOUTUBE, goal: 'debounce' } });

      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toMatchObject({
        analysisId: expect.any(String),
        brief: { source: { kind: 'youtube', id: YOUTUBE_ID }, goal: 'debounce', concepts: modelAnalysis.concepts },
      });
      expect(JSON.parse(textOf(result))).toEqual(result.structuredContent);
    } finally {
      await close();
    }
  });

  it('analyze_video reports engine failures as tool errors with the stable code', async () => {
    const analyzer = youtubeAnalyzer();
    const { client, close } = await connectClient(analyzer);
    try {
      const result = await client.callTool({ name: 'analyze_video', arguments: { video: 'relative/clip.mp4' } });

      expect(result.isError).toBe(true);
      expect(textOf(result)).toMatch(/^invalid_source: /);
      expect(analyzer.analyze).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  });

  it('inspect_segment rejects an analysis ID that was never issued', async () => {
    const { client, close } = await connectClient(youtubeAnalyzer());
    try {
      const result = await client.callTool({
        name: 'inspect_segment',
        arguments: { analysisId: 'not-issued', startSeconds: 0, endSeconds: 1 },
      });

      expect(result.isError).toBe(true);
      expect(textOf(result)).toMatch(/^unknown_analysis: /);
    } finally {
      await close();
    }
  });

  it('inspect_segment reports reinspection_unsupported for a YouTube analysis', async () => {
    const { client, close } = await connectClient(youtubeAnalyzer());
    try {
      const analysis = await client.callTool({ name: 'analyze_video', arguments: { video: YOUTUBE } });
      const result = await client.callTool({
        name: 'inspect_segment',
        arguments: { analysisId: analysisIdOf(analysis), startSeconds: 0, endSeconds: 1 },
      });

      expect(textOf(result)).toMatch(/^reinspection_unsupported: /);
    } finally {
      await close();
    }
  });

  it('keeps only the 20 most recent analyses for inspect_segment', async () => {
    const { client, close } = await connectClient(youtubeAnalyzer());
    try {
      const ids: string[] = [];
      for (let index = 0; index < 21; index += 1) {
        const video = `https://youtu.be/AAAAAAAAA${String(index).padStart(2, '0')}`;
        ids.push(analysisIdOf(await client.callTool({ name: 'analyze_video', arguments: { video } })));
      }

      const evicted = await client.callTool({
        name: 'inspect_segment',
        arguments: { analysisId: ids[0], startSeconds: 0, endSeconds: 1 },
      });
      const kept = await client.callTool({
        name: 'inspect_segment',
        arguments: { analysisId: ids[20], startSeconds: 0, endSeconds: 1 },
      });

      expect(textOf(evicted)).toMatch(/^unknown_analysis: /);
      expect(textOf(kept)).toMatch(/^reinspection_unsupported: /);
    } finally {
      await close();
    }
  });
});
