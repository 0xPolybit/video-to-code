import { Client, InMemoryTransport } from '@modelcontextprotocol/client';
import type { VideoAnalyzer } from '../src/analysis/analyze.js';
import { createVideoToCodeServer } from '../src/mcp/server.js';

/** Connects a new server and client over an in-memory transport. Call `close` when done. */
export async function connectClient(analyzer: VideoAnalyzer) {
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

export function textOf(result: { content: unknown[] }): string {
  return (result.content[0] as { text: string }).text;
}

export function analysisIdOf(result: { structuredContent?: unknown }): string {
  return (result.structuredContent as { analysisId: string }).analysisId;
}
