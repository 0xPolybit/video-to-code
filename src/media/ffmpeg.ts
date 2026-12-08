import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { EngineError } from '../errors.js';

const execFileAsync = promisify(execFile);

/** Runs ffmpeg or ffprobe without a shell. Failures map to stable codes; raw tool output is never shown. */
export async function runTool(
  tool: 'ffmpeg' | 'ffprobe',
  args: string[],
  maxBuffer = 1024 * 1024,
): Promise<{ stdout: string; stderr: string }> {
  try {
    return await execFileAsync(tool, args, { encoding: 'utf8', maxBuffer, timeout: 300_000 });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new EngineError('ffmpeg_missing', 'FFmpeg is not installed or not on PATH.');
    }
    if ((error as { killed?: boolean }).killed) {
      throw new EngineError('processing_timeout', 'FFmpeg did not finish in time.');
    }
    throw new EngineError('unreadable_media', 'The file could not be read as video.');
  }
}

export interface MediaInfo {
  durationSeconds: number;
  hasAudio: boolean;
}

/** Reads the duration and whether an audio stream exists. Files without a readable video stream are rejected. */
export async function probe(path: string): Promise<MediaInfo> {
  const { stdout } = await runTool('ffprobe', [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    path,
  ]);
  const unreadable = new EngineError('unreadable_media', 'The file has no readable video stream.');
  let info: { format?: { duration?: string }; streams?: { codec_type?: string }[] };
  try {
    info = JSON.parse(stdout);
  } catch {
    throw unreadable;
  }
  const streams = info.streams ?? [];
  const durationSeconds = Number(info.format?.duration);
  if (!streams.some((stream) => stream.codec_type === 'video') || !(durationSeconds > 0)) throw unreadable;
  return { durationSeconds, hasAudio: streams.some((stream) => stream.codec_type === 'audio') };
}
