import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EngineError } from '../src/engine/errors.js';
import { parseYouTubeVideoId, resolveVideoSource } from '../src/engine/source.js';

const VIDEO_ID = 'aBcDeFgHiJk';

describe('parseYouTubeVideoId', () => {
  it.each([
    `https://www.youtube.com/watch?v=${VIDEO_ID}`,
    `https://youtube.com/watch?v=${VIDEO_ID}&t=42s`,
    `https://m.youtube.com/watch?v=${VIDEO_ID}`,
    `https://youtu.be/${VIDEO_ID}?si=abc`,
    `https://www.youtube.com/shorts/${VIDEO_ID}`,
  ])('accepts %s', (input) => {
    expect(parseYouTubeVideoId(input)).toBe(VIDEO_ID);
  });

  it.each([
    `http://www.youtube.com/watch?v=${VIDEO_ID}`,
    'https://www.youtube.com/@somechannel',
    'https://www.youtube.com/watch?v=short',
    `https://example.com/watch?v=${VIDEO_ID}`,
    'not a url',
  ])('rejects %s', (input) => {
    expect(parseYouTubeVideoId(input)).toBeNull();
  });
});

describe('resolveVideoSource', () => {
  // Synchronous setup: the it.each table below needs these paths at collection time.
  const dir = mkdtempSync(path.join(os.tmpdir(), 'vtc-source-'));
  writeFileSync(path.join(dir, 'clip.MP4'), 'not really a video');
  writeFileSync(path.join(dir, 'clip.webm'), 'not really a video');
  writeFileSync(path.join(dir, 'notes.mov'), 'not really a video');
  mkdirSync(path.join(dir, 'folder.mp4'));

  afterAll(async () => {
    await rm(dir, { recursive: true, force: true });
  });

  it('returns the canonical YouTube URL for a short link', async () => {
    await expect(resolveVideoSource(`https://youtu.be/${VIDEO_ID}`)).resolves.toEqual({
      kind: 'youtube',
      videoId: VIDEO_ID,
      url: `https://www.youtube.com/watch?v=${VIDEO_ID}`,
    });
  });

  it('accepts absolute local MP4 and WebM files, ignoring extension case', async () => {
    await expect(resolveVideoSource(path.join(dir, 'clip.MP4'))).resolves.toMatchObject({
      kind: 'local',
      fileName: 'clip.MP4',
      mimeType: 'video/mp4',
    });
    await expect(resolveVideoSource(path.join(dir, 'clip.webm'))).resolves.toMatchObject({
      kind: 'local',
      mimeType: 'video/webm',
    });
  });

  it.each([
    ['a relative path', 'clip.mp4', 'invalid_source'],
    ['an unsupported format', path.join(dir, 'notes.mov'), 'unsupported_format'],
    ['a missing file', path.join(dir, 'missing.mp4'), 'file_not_found'],
    ['a directory', path.join(dir, 'folder.mp4'), 'file_not_found'],
    ['a non-YouTube https link', 'https://vimeo.com/123', 'invalid_source'],
  ])('rejects %s with %s', async (_label, input, code) => {
    const error = await resolveVideoSource(input).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(EngineError);
    expect((error as EngineError).code).toBe(code);
  });

  it('rejects local files above the size limit before any upload', async () => {
    const error = await resolveVideoSource(path.join(dir, 'clip.webm'), 0).catch((caught: unknown) => caught);
    expect((error as EngineError).code).toBe('file_too_large');
  });
});
