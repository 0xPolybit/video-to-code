import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { run } from '../src/cli/run.js';
import { EngineError } from '../src/errors.js';
import { probe, runTool } from '../src/media/ffmpeg.js';
import { assertDuration, baseInterval, prepareLocalMedia, windowsAround } from '../src/media/prepare.js';
import { prepareSegment } from '../src/media/segment.js';

const exec = promisify(execFile);

async function codeOf(promise: Promise<unknown>): Promise<string> {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(EngineError);
  return (error as EngineError).code;
}

describe('sampling rules', () => {
  it('spaces base frames at least a second apart, and stays within the frame cap for long videos', () => {
    expect(baseInterval(4)).toBe(1);
    expect(baseInterval(600)).toBe(10);
  });

  it('merges scene changes within a second of each other, and clips windows to the video', () => {
    expect(windowsAround([1, 1.5, 9], 10)).toEqual([
      { start: 0, end: 2.5 },
      { start: 8, end: 10 },
    ]);
  });
});

describe('duration bound', () => {
  it('accepts videos up to 30 minutes and refuses longer ones', () => {
    expect(() => assertDuration(1800)).not.toThrow();
    expect(() => assertDuration(1801)).toThrow(EngineError);
  });
});

describe('ffmpeg_missing error path', () => {
  it('throws ffmpeg_missing when the tool is not on PATH', async () => {
    const emptyDir = mkdtempSync(path.join(os.tmpdir(), 'vtc-empty-'));
    const originalPath = process.env.PATH ?? '';
    try {
      process.env.PATH = emptyDir;
      const error = await runTool('ffmpeg', ['-version']).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(EngineError);
      expect((error as EngineError).code).toBe('ffmpeg_missing');
    } finally {
      process.env.PATH = originalPath;
      await rm(emptyDir, { recursive: true, force: true });
    }
  });
});

const ffmpegInstalled = await exec('ffmpeg', ['-version']).then(
  () => true,
  () => false,
);

describe.skipIf(!ffmpegInstalled)('local media with FFmpeg', () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'vtc-fixtures-'));
  const silent = path.join(dir, 'static-silent.webm');
  const fast = path.join(dir, 'fast-silent.mp4');
  const withAudio = path.join(dir, 'tone.mp4');
  const corrupt = path.join(dir, 'corrupt.mp4');

  beforeAll(async () => {
    writeFileSync(corrupt, 'this is not a video');
    const quiet = ['-v', 'error', '-y'];
    await exec('ffmpeg', [
      ...quiet,
      '-f',
      'lavfi',
      '-i',
      'color=c=blue:size=320x240:rate=10:duration=4',
      '-an',
      '-c:v',
      'libvpx',
      '-b:v',
      '200k',
      silent,
    ]);
    await exec('ffmpeg', [
      ...quiet,
      '-f',
      'lavfi',
      '-i',
      'color=c=black:size=320x240:rate=10:duration=0.5',
      '-f',
      'lavfi',
      '-i',
      'color=c=white:size=320x240:rate=10:duration=0.5',
      '-filter_complex',
      '[0:v][1:v][0:v][1:v][0:v][1:v][0:v][1:v]concat=n=8:v=1:a=0',
      '-an',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      fast,
    ]);
    await exec('ffmpeg', [
      ...quiet,
      '-f',
      'lavfi',
      '-i',
      'testsrc=size=320x240:rate=10:duration=4',
      '-f',
      'lavfi',
      '-i',
      'sine=frequency=440:duration=4',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-c:a',
      'aac',
      '-shortest',
      withAudio,
    ]);
  });

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('reads the duration and whether an audio stream exists', async () => {
    expect((await probe(silent)).hasAudio).toBe(false);
    const info = await probe(withAudio);
    expect(info.hasAudio).toBe(true);
    expect(info.durationSeconds).toBeCloseTo(4, 0);
  });

  it('rejects a corrupt file with unreadable_media', async () => {
    expect(await codeOf(probe(corrupt))).toBe('unreadable_media');
  });

  it('samples a static silent clip evenly and reports that no scene changed', async () => {
    const media = await prepareLocalMedia(silent);
    try {
      expect(media.frames.map((frame) => frame.atSeconds)).toEqual([0, 1, 2, 3]);
      expect(media.frames.every((frame) => !frame.dense)).toBe(true);
      expect(media.audio).toBeNull();
      expect(media.limitations.join(' ')).toMatch(/no audio track/);
      expect(media.limitations.join(' ')).toMatch(/No scene changes/);
    } finally {
      await rm(media.dir, { recursive: true, force: true });
    }
  });

  it('samples a fast interaction densely, within the video', async () => {
    const media = await prepareLocalMedia(fast);
    try {
      const dense = media.frames.filter((frame) => frame.dense);
      expect(dense.length).toBeGreaterThan(0);
      expect(dense.every((frame) => frame.atSeconds >= 0 && frame.atSeconds <= media.durationSeconds)).toBe(true);
      expect(media.limitations.join(' ')).toMatch(/fast-change window/);
    } finally {
      await rm(media.dir, { recursive: true, force: true });
    }
  });

  it('samples only the requested range of a local file', async () => {
    const media = await prepareSegment(fast, 1, 2, 4, false);
    try {
      expect(media.frames.length).toBeGreaterThan(0);
      expect(media.frames.every((frame) => frame.dense && frame.atSeconds >= 1 && frame.atSeconds <= 2)).toBe(true);
    } finally {
      await rm(media.dir, { recursive: true, force: true });
    }
  });

  it('extracts the audio track when the file has one', async () => {
    const media = await prepareLocalMedia(withAudio);
    try {
      expect(media.audio).not.toBeNull();
      expect(media.audio && existsSync(media.audio)).toBe(true);
    } finally {
      await rm(media.dir, { recursive: true, force: true });
    }
  });

  it('the CLI reports a corrupt file with its code and exit 1', async () => {
    let stderr = '';
    const code = await run(['analyze', corrupt, '--analyzer', 'mock'], {
      env: {},
      stdout: { write: () => true },
      stderr: {
        write: (text) => {
          stderr += text;
          return true;
        },
      },
    });

    expect(code).toBe(1);
    expect(stderr).toContain('unreadable_media');
  });
});
