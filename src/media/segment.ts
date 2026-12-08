import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runTool } from './ffmpeg.js';
import { DENSE_STEP, framesWithPrefix, type MediaBundle } from './prepare.js';

/** Longest range inspect_segment re-samples. Keeps the frame count and audio size bounded. */
export const MAX_SEGMENT_SECONDS = 60;

/** Samples one range of a local file at the dense step, plus its audio. The caller removes `dir`. */
export async function prepareSegment(
  path: string,
  startSeconds: number,
  endSeconds: number,
  durationSeconds: number,
  hasAudio: boolean,
): Promise<MediaBundle> {
  const dir = await mkdtemp(join(tmpdir(), 'vtc-segment-'));
  try {
    const span = [
      '-hide_banner',
      '-loglevel',
      'error',
      '-ss',
      String(startSeconds),
      '-i',
      path,
      '-t',
      String(endSeconds - startSeconds),
    ];
    await runTool('ffmpeg', [
      ...span,
      '-an',
      '-vf',
      `fps=${1 / DENSE_STEP},scale=640:-2`,
      '-q:v',
      '4',
      join(dir, 'seg_%04d.jpg'),
    ]);
    const frames = await Promise.all(
      (await framesWithPrefix(dir, 'seg_')).map(async (file, index) => ({
        id: `f${index + 1}`,
        atSeconds: startSeconds + index * DENSE_STEP,
        dense: true,
        data: (await readFile(file)).toString('base64'),
      })),
    );
    const audio = hasAudio ? join(dir, 'audio.wav') : null;
    if (audio) await runTool('ffmpeg', [...span, '-vn', '-ac', '1', '-ar', '16000', '-c:a', 'pcm_s16le', audio]);
    return {
      dir,
      durationSeconds,
      hasAudio,
      frames,
      audio,
      limitations: [
        `Frames from ${startSeconds} to ${endSeconds} s were sampled every ${DENSE_STEP} s, so their times are approximate to that step.`,
      ],
    };
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
}
