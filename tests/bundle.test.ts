import { copyFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';
import { afterAll, describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const bundle = path.join(root, 'server/mcp-server.cjs');
// A folder with no node_modules proves an install can start the committed bundle as-is.
const standalone = mkdtempSync(path.join(tmpdir(), 'video-to-code-bundle-'));

afterAll(() => {
  rmSync(standalone, { recursive: true, force: true });
});

describe('committed server bundle', () => {
  it('starts and lists both tools without node_modules', async () => {
    const copy = path.join(standalone, 'mcp-server.cjs');
    copyFileSync(bundle, copy);

    const transport = new StdioClientTransport({
      command: process.execPath,
      args: [copy],
      cwd: standalone,
      stderr: 'pipe',
    });
    const client = new Client({ name: 'bundle-test', version: '0.0.0' });

    try {
      await client.connect(transport);
      const tools = await client.listTools();
      expect(tools.tools.map((tool) => tool.name).sort()).toEqual(['analyze_video', 'inspect_segment']);
    } finally {
      await client.close();
    }
  }, 20_000);
});
