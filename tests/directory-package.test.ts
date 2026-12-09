import { isUtf8 } from 'node:buffer';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const directory = path.join(root, 'directory');
const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string };

function walk(current: string): string[] {
  return readdirSync(current, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(current, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

const files = walk(directory);
const relative = files.map((file) => path.relative(directory, file).replaceAll('\\', '/'));
const textFiles = relative.filter((file) => /\.(md|json)$/i.test(file) || file === 'LICENSE');
const imageFiles = relative.filter((file) => /\.(png|jpe?g|gif|webp|ico)$/i.test(file));
const TEXT_LIMIT = 500 * 1024;
const IMAGE = /\.(png|jpe?g|gif|webp|ico)$/i;
const ALLOWED = /\.(md|json|png|jpe?g|gif|webp|ico)$/i;
const WINDOWS_DEVICE = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i;

const plugin = JSON.parse(readFileSync(path.join(directory, '.claude-plugin/plugin.json'), 'utf8')) as Record<
  string,
  unknown
>;
const skill = readFileSync(path.join(directory, 'skills/video-to-plan/SKILL.md'), 'utf8');
const readme = readFileSync(path.join(directory, 'README.md'), 'utf8');

describe('directory submission package', () => {
  it('holds only text, JSON and allowed images', () => {
    for (const file of relative) {
      expect(file === 'LICENSE' || ALLOWED.test(file), file).toBe(true);
      expect(file.startsWith('package.json') || file.startsWith('pnpm-') || file.startsWith('package-lock'), file).toBe(
        false,
      );
    }
    expect(relative).toContain('.claude-plugin/plugin.json');
    expect(relative).toContain('.claude-plugin/icon.png');
    expect(relative).toContain('skills/video-to-plan/SKILL.md');
  });

  it('ships no local MCP server or other restricted component', () => {
    expect(plugin.name).toBe('video-to-plan');
    expect(plugin.version).toBe(pkg.version);
    expect(plugin.icon).toBe('./.claude-plugin/icon.png');
    expect(plugin).not.toHaveProperty('mcpServers');
    expect(plugin).not.toHaveProperty('network');
    expect(relative).not.toContain('.mcp.json');
    expect(relative).not.toContain('mcp.json');
  });

  it('runs the published CLI at the package version', () => {
    expect(skill).toMatch(/^---\nname: video-to-plan\ndescription: .+\n---\n/);
    expect(skill).toContain(`video-to-code@${pkg.version}`);
    expect(skill).toContain('--json');
    expect(skill).not.toContain('analyze_video');
    expect(skill).not.toContain('inspect_segment');
  });

  it('describes the listing in at least 40 words', () => {
    const words = readme
      .replace(/```[\s\S]*?```/g, ' ')
      .split(/\s+/)
      .filter(Boolean);
    expect(words.length).toBeGreaterThanOrEqual(40);
  });

  it('keeps text files UTF-8, small, and free of shebangs', () => {
    let textBytes = 0;
    for (const file of relative) {
      if (IMAGE.test(file)) continue;
      const buffer = readFileSync(path.join(directory, file));
      textBytes += buffer.length;
      expect(isUtf8(buffer), `${file} is UTF-8`).toBe(true);
      expect(buffer.includes(0), `${file} has no NUL bytes`).toBe(false);
      expect(buffer.subarray(0, 2).toString(), `${file} has no shebang`).not.toBe('#!');
    }
    expect(textFiles.length).toBeGreaterThan(0);
    expect(textBytes).toBeLessThanOrEqual(TEXT_LIMIT);
    for (const image of imageFiles) {
      expect(readFileSync(path.join(directory, image)).subarray(1, 4).toString(), `${image} is a real PNG`).toBe('PNG');
    }
  });

  it('uses names every computer keeps', () => {
    for (const file of relative) {
      for (const part of file.split('/')) {
        expect(part, file).not.toMatch(/[:*?"<>|]/);
        expect(part, file).not.toMatch(/[. ]$/);
        expect(part, file).not.toMatch(WINDOWS_DEVICE);
        expect(part, file).toMatch(/^[A-Za-z0-9._-]+$/);
      }
    }
  });
});
