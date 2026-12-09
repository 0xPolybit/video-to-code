import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { mockAnalyzer } from '../src/analysis/mock.js';
import { connectClient } from './mcp-helpers.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readText = (file: string): string => readFileSync(path.join(root, file), 'utf8');
// biome-ignore lint/suspicious/noExplicitAny: the assertions below check the fields each fixture is read for
const readJson = (file: string): any => JSON.parse(readText(file));

describe('plugin packaging', () => {
  const pkg = readJson('package.json');

  it('keeps the Claude Code and Codex manifests on the package version', () => {
    expect(readJson('.claude-plugin/plugin.json')).toMatchObject({ name: 'video-to-code', version: pkg.version });
    expect(readJson('.codex-plugin/plugin.json')).toMatchObject({
      name: 'video-to-code',
      version: pkg.version,
      skills: './skills/',
    });
  });

  it('points the Claude Code MCP server at the committed bundle', () => {
    const server = readJson('.claude-plugin/plugin.json').mcpServers['video-to-code'];

    expect(server.command).toBe('node');
    expect(server.args).toEqual([`\${CLAUDE_PLUGIN_ROOT}/server/mcp-server.cjs`]);
    // Install copies the plugin without running pnpm, so the bundle must be committed.
    expect(existsSync(path.join(root, 'server/mcp-server.cjs'))).toBe(true);
  });

  it('has a root plugin.json, because Codex does not load mcp.json without it', () => {
    expect(readJson('plugin.json')).toMatchObject({ name: 'video-to-code', version: pkg.version });
  });

  it('declares the directory listing fields Anthropic reads', () => {
    expect(readJson('.claude-plugin/plugin.json')).toMatchObject({
      displayName: 'Video to Code',
      icon: './assets/logo.png',
      homepage: 'https://github.com/0xPolybit/video-to-code',
      repository: 'https://github.com/0xPolybit/video-to-code',
      author: { name: 'Swastik Biswas' },
    });
  });

  it('has no root .mcp.json, because Codex loads that file and cannot expand the CLAUDE_PLUGIN_ROOT placeholder', () => {
    expect(existsSync(path.join(root, '.mcp.json'))).toBe(false);
  });

  it('ships one shared SKILL.md with frontmatter and the stop-at-plan rule', () => {
    const skill = readText('skills/video-to-code/SKILL.md');

    expect(skill).toMatch(/^---\nname: video-to-code\ndescription: .+\n---\n/);
    expect(skill).toContain('analyze_video');
    expect(skill).toContain('Stop at the plan');
  });

  it('lists the plugin from the repository root in both marketplaces', () => {
    expect(readJson('.claude-plugin/marketplace.json').plugins[0]).toMatchObject({
      name: 'video-to-code',
      source: './',
    });
    expect(readJson('.agents/plugins/marketplace.json').plugins[0].source).toEqual({
      source: 'local',
      path: './',
    });
  });

  it('ships the Codex MCP server in mcp.json, started from the plugin root', () => {
    expect(readJson('mcp.json').mcpServers['video-to-code']).toEqual({
      type: 'stdio',
      command: 'node',
      args: ['server/mcp-server.cjs'],
      cwd: './',
    });
  });

  it('declares the Google hosts the engine reaches', () => {
    expect(readJson('.claude-plugin/plugin.json').network.hosts).toEqual([
      'generativelanguage.googleapis.com',
      'youtube.googleapis.com',
    ]);
  });

  it('reports the package version from the MCP server', async () => {
    const { client, close } = await connectClient(mockAnalyzer);
    try {
      expect(client.getServerVersion()).toMatchObject({ name: 'video-to-code', version: pkg.version });
    } finally {
      await close();
    }
  });
});
