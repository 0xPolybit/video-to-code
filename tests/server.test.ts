import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import { describe, expect, it, vi } from 'vitest';
import type { VideoAnalyzer } from '../src/analysis/analyze.js';
import type { ModelAnalysis } from '../src/analysis/schema.js';
import { createVideoToCodeServer } from '../src/mcp/server.js';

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

async function connectClient(analyzer: VideoAnalyzer) {
  const server = createVideoToCodeServer(analyzer);
  const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
  await server.connect(serverTransport);
  const client = new Client({ name: 'test-client', version: '0.0.0' });
  await client.connect(clientTransport);
  return {
    client,
    async close() {
      await client.close();
      await server.close();
    },
  };
}

describe('video-to-code MCP server', () => {
  it('exposes one read-only analyze_video tool with a required video input', async () => {
    const { client, close } = await connectClient({ name: 'gemini', fetchesYouTubeMetadata: false, analyze: vi.fn() });
    try {
      const { tools } = await client.listTools();

      expect(tools.map((tool) => tool.name)).toEqual(['analyze_video']);
      expect(tools[0]?.inputSchema.required).toEqual(['video']);
      expect(tools[0]?.annotations?.readOnlyHint).toBe(true);
    } finally {
      await close();
    }
  });

  it('returns the analysis as structured content and as JSON text', async () => {
    const analyzer: VideoAnalyzer = {
      name: 'gemini',
      fetchesYouTubeMetadata: false,
      analyze: vi.fn(async () => modelAnalysis),
    };
    const { client, close } = await connectClient(analyzer);
    try {
      const result = await client.callTool({
        name: 'analyze_video',
        arguments: { video: 'https://youtu.be/aBcDeFgHiJk', goal: 'debounce' },
      });

      expect(result.isError).toBeFalsy();
      expect(result.structuredContent).toMatchObject({
        source: { kind: 'youtube', id: 'aBcDeFgHiJk' },
        goal: 'debounce',
        concepts: modelAnalysis.concepts,
      });
      const text = result.content[0];
      expect(text?.type).toBe('text');
      expect(JSON.parse((text as { text: string }).text)).toEqual(result.structuredContent);
    } finally {
      await close();
    }
  });

  it('reports engine failures as tool errors with the stable error code', async () => {
    const analyzer: VideoAnalyzer = { name: 'gemini', fetchesYouTubeMetadata: false, analyze: vi.fn() };
    const { client, close } = await connectClient(analyzer);
    try {
      const result = await client.callTool({
        name: 'analyze_video',
        arguments: { video: 'relative/clip.mp4' },
      });

      expect(result.isError).toBe(true);
      expect((result.content[0] as { text: string }).text).toMatch(/^invalid_source: /);
      expect(analyzer.analyze).not.toHaveBeenCalled();
    } finally {
      await close();
    }
  });
});
