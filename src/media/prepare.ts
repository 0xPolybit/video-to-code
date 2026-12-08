import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EngineError } from '../errors.js';
import { probe, runTool } from './ffmpeg.js';

/** Sampled frames and audio from one local file. The caller removes `dir` when analysis ends. */
export interface MediaBundle {
  dir: string;
  durationSeconds: number;
  hasAudio: boolean;
  frames: { id: string; atSeconds: number; dense: boolean; data: string }[];
  audio: string | null;
  limitations: string[];
}

export const BASE_FRAME_CAP = 60;
export const DENSE_WINDOW_CAP = 8;
const SCENE_THRESHOLD = 0.3;
export const DENSE_STEP = 0.5;
const WINDOW_PAD = 1;

/** Processing bound: a local video longer than this is refused before any frame is sampled. */
export const MAX_DURATION_SECONDS = 30 * 60;

export function assertDuration(durationSeconds: number): void {
  if (durationSeconds > MAX_DURATION_SECONDS) {
    throw new EngineError('media_too_long', `The video is longer than ${MAX_DURATION_SECONDS / 60} minutes.`);
  }
}

/** Seconds between base frames: at least one second, and at most BASE_FRAME_CAP frames in total. */
export function baseInterval(durationSeconds: number): number {
  return Math.max(1, durationSeconds / BASE_FRAME_CAP);
}

/** Turns scene changes into windows: one second either side of each change, merged when they overlap. */
export function windowsAround(changes: number[], durationSeconds: number): { start: number; end: number }[] {
  const windows: { start: number; end: number }[] = [];
  for (const at of [...changes].sort((a, b) => a - b)) {
    const start = Math.max(0, at - WINDOW_PAD);
    const end = Math.min(durationSeconds, at + WINDOW_PAD);
    const last = windows.at(-1);
    if (last && start <= last.end) last.end = Math.max(last.end, end);
    else windows.push({ start, end });
  }
  return windows;
}

export async function framesWithPrefix(dir: string, prefix: string): Promise<string[]> {
  const names = await readdir(dir);
  return names
    .filter((name) => name.startsWith(prefix) && name.endsWith('.jpg'))
    .sort()
    .map((name) => join(dir, name));
}

async function sceneChanges(path: string): Promise<number[]> {
  const { stderr } = await runTool(
    'ffmpeg',
    [
      '-hide_banner',
      '-nostats',
      '-i',
      path,
      '-an',
      '-vf',
      `select='gt(scene\\,${SCENE_THRESHOLD})',showinfo`,
      '-f',
      'null',
      '-',
    ],
    64 * 1024 * 1024,
  );
  return [...stderr.matchAll(/pts_time:([\d.]+)/g)].map((match) => Number(match[1]));
}

/** Samples a local file with FFmpeg: evenly spaced frames, denser frames around fast changes, and the audio track. */
export async function prepareLocalMedia(path: string): Promise<MediaBundle> {
  const { durationSeconds, hasAudio } = await probe(path);
  assertDuration(durationSeconds);
  const dir = await mkdtemp(join(tmpdir(), 'vtc-media-'));
  try {
    const interval = baseInterval(durationSeconds);
    const quiet = ['-hide_banner', '-loglevel', 'error'];
    await runTool('ffmpeg', [
      ...quiet,
      '-i',
      path,
      '-an',
      '-vf',
      `fps=${1 / interval},scale=640:-2`,
      '-q:v',
      '4',
      join(dir, 'base_%04d.jpg'),
    ]);
    const base = (await framesWithPrefix(dir, 'base_')).map((file, index) => ({
      file,
      atSeconds: index * interval,
      dense: false,
    }));

    const windows = windowsAround(await sceneChanges(path), durationSeconds);
    const dense: { file: string; atSeconds: number; dense: boolean }[] = [];
    for (const [index, window] of windows.slice(0, DENSE_WINDOW_CAP).entries()) {
      if (window.end - window.start < DENSE_STEP) continue;
      await runTool('ffmpeg', [
        ...quiet,
        '-ss',
        String(window.start),
        '-i',
        path,
        '-t',
        String(window.end - window.start),
        '-an',
        '-vf',
        `fps=${1 / DENSE_STEP},scale=640:-2`,
        '-q:v',
        '4',
        join(dir, `dense${index}_%03d.jpg`),
      ]);
      const files = await framesWithPrefix(dir, `dense${index}_`);
      for (const [offset, file] of files.entries()) {
        dense.push({ file, atSeconds: window.start + offset * DENSE_STEP, dense: true });
      }
    }

    const audio = hasAudio ? join(dir, 'audio.wav') : null;
    if (audio) {
      await runTool('ffmpeg', [...quiet, '-i', path, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', audio]);
    }

    const frames = await Promise.all(
      [...base, ...dense].map(async (frame, index) => ({
        id: `f${index + 1}`,
        atSeconds: frame.atSeconds,
        dense: frame.dense,
        data: (await readFile(frame.file)).toString('base64'),
      })),
    );

    const limitations = [
      `Frames were sampled every ${interval.toFixed(1)} s across ${durationSeconds.toFixed(1)} s of video, so changes between samples can be missed.`,
    ];
    if (!hasAudio) limitations.push('The file has no audio track, so speech was not analyzed.');
    if (windows.length === 0) {
      limitations.push('No scene changes were found, so no segment was sampled at a higher rate.');
    } else {
      limitations.push(
        `${windows.length} fast-change window(s) were sampled every ${DENSE_STEP} s, so their frame times are approximate to that step.`,
      );
    }
    if (windows.length > DENSE_WINDOW_CAP) {
      limitations.push(
        `Only the first ${DENSE_WINDOW_CAP} of ${windows.length} fast-change windows were sampled densely.`,
      );
    }
    return { dir, durationSeconds, hasAudio, frames, audio, limitations };
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
}
