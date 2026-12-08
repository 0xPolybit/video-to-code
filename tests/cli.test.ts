import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type CliIo, formatResult, run } from '../src/cli/run.js';

const VIDEO = 'https://youtu.be/aBcDeFgHiJk';

/** Captures what the CLI prints, so tests can assert on it without a terminal. */
function capture(env: NodeJS.ProcessEnv = {}) {
  let stdout = '';
  let stderr = '';
  const io: CliIo = {
    env,
    stdout: {
      write: (text) => {
        stdout += text;
        return true;
      },
    },
    stderr: {
      write: (text) => {
        stderr += text;
        return true;
      },
    },
  };
  return { io, stdout: () => stdout, stderr: () => stderr };
}

describe('video-to-code CLI', () => {
  it('analyzes offline with the mock analyzer and labels the output as not read from media', async () => {
    const out = capture();

    const code = await run(['analyze', VIDEO, '--analyzer', 'mock', '--goal', 'debounce'], out.io);

    expect(code).toBe(0);
    expect(out.stdout()).toContain('Analyzer: mock (no media was read');
    expect(out.stdout()).toContain('Goal:     debounce');
    expect(out.stdout()).toContain('Example concept');
    expect(out.stdout()).toContain('- inferred (inference)');
    expect(out.stdout()).toContain(
      'Inputs:   frames not_fetched, speech not_fetched, title not_fetched, description not_fetched',
    );
  });

  it('prints the result as JSON, with inputs that match the analyzer', async () => {
    const out = capture();

    expect(await run(['analyze', VIDEO, '--analyzer', 'mock', '--json'], out.io)).toBe(0);
    expect(JSON.parse(out.stdout())).toMatchObject({
      analyzer: 'mock',
      source: { kind: 'youtube', id: 'aBcDeFgHiJk' },
      inputs: { frames: 'not_fetched' },
    });
  });

  it('exits 1 and names the error code for an unsupported source', async () => {
    const out = capture();

    expect(await run(['analyze', 'https://vimeo.com/1', '--analyzer', 'mock'], out.io)).toBe(1);
    expect(out.stderr()).toMatch(/^error: invalid_source:/);
  });

  it('exits 1 with missing_api_key when Gemini is selected without a key', async () => {
    const out = capture({});

    expect(await run(['analyze', VIDEO], out.io)).toBe(1);
    expect(out.stderr()).toMatch(/^error: missing_api_key:/);
  });

  it.each([
    ['no arguments', []],
    ['a missing video', ['analyze']],
    ['an unknown analyzer', ['analyze', VIDEO, '--analyzer', 'bogus']],
    ['an unknown option', ['analyze', VIDEO, '--nope']],
    ['an unknown command', ['explain', VIDEO]],
  ])('exits 2 with usage for %s', async (_label, argv) => {
    const out = capture();

    expect(await run(argv, out.io)).toBe(2);
    expect(out.stderr()).toContain('Usage: video-to-code analyze');
  });

  it('prints help and exits 0', async () => {
    const out = capture();

    expect(await run(['--help'], out.io)).toBe(0);
    expect(out.stdout()).toContain('Usage: video-to-code analyze');
  });

  it('formats evidence labels, seconds and open questions', () => {
    const result = JSON.parse(readFileSync(new URL('./fixtures/tutorial-narration-gap.json', import.meta.url), 'utf8'));
    const text = formatResult(result);

    expect(text).toContain('stated (speech 6-14s): The narrator says the file downloads in the background.');
    expect(text).toContain('Open questions\n- Does a download start');
  });
});
