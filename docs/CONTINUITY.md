# Continuity

Keep this file under 80 lines. Dated entries only. No raw logs.

## Current goal

Local-video pipeline: analyze local MP4 and WebM files through the CLI. FFmpeg samples frames and extracts
the audio track, denser frames inspect fast-change windows, and Gemini analyzes the samples into the
evidence schema. Missing inputs and sampling limits appear in the result.

## Decisions

- 2026-12-08: FFmpeg is an external tool on PATH, not an npm dependency. A missing tool fails with
  `ffmpeg_missing`.
- 2026-12-08: Local files are no longer uploaded whole. The model gets frames as images, and the audio
  track as an uploaded WAV. YouTube links are unchanged.
- 2026-12-08: Base frames are at least 1 s apart and at most 60. Scene changes (threshold 0.3) become
  windows one second either side, sampled every 0.5 s. At most 8 windows are sampled.
- 2026-12-08: Frame references must match a sampled frame's ID and time. A time past the video's end is
  rejected. For local files, `durationSeconds` comes from ffprobe.
- 2026-12-08: A file with no audio track reports speech `unavailable`. Sampling limits go in
  `limitations`. The CLI prints the inputs line.
- 2026-12-08: Temp media is removed after each analysis, including after a failure.

## Verified progress

- 2026-12-08: Lint, typecheck and build pass. 83 tests pass, with the live test skipped. The FFmpeg tests
  generate silent, static, fast-change and audio clips, plus a corrupt file.
- 2026-12-08: The static clip's frames fall on the grid 0, 1, 2 and 3 s. The fast-change clip gets a dense
  window. The corrupt file exits 1 with `unreadable_media`. No temp directories remain.

## Blockers

- Live Gemini calls: no `GEMINI_API_KEY` here. The model ID `gemini-4-hydrogen`, the image and audio parts,
  and prompt-only JSON are unverified against the live API.
- Dense frame times come from `-ss` seeking, so they are approximate to 0.5 s. The check compares the
  sampled times, not the decoded frame timestamps.
- Plugin directory listing: no icon yet.

## Next step

Run a live analysis of a local clip with a real key. Confirm that the API accepts the image and WAV parts,
and that the model cites frame IDs that resolve.
