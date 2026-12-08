# Continuity

Keep under 80 lines. Dated entries only. No raw logs.

## Goal

- 2026-12-08: Expose the engine over MCP. `analyze_video` returns an analysisId and a brief. `inspect_segment` re-samples one range of a local file for detailed evidence. Bounds and temp cleanup apply to both tools.

## Decisions

- 2026-12-08: `analyze_video` returns `{ analysisId, brief }`. The brief is the previous result. This is a breaking change for MCP clients, and the README notes it.
- 2026-12-08: `inspect_segment` works for local files only. YouTube analyses return `reinspection_unsupported`.
- 2026-12-08: Bounds: local files 1 GB (was 2 GB) and 30 minutes (`media_too_long`). Inspection ranges are at most 60 s (`invalid_range`). FFmpeg calls keep their 300 s timeout. `gemini.ts` is unchanged; inspection reuses the same analyzer.
- 2026-12-08: The server keeps the 20 most recent analyses in memory. Older IDs return `unknown_analysis`.
- 2026-12-08: `verifyTimes` checks cited times for local files only: the whole video for analysis, the requested range for inspection. YouTube analyses have no sampled media, so nothing is checked for them.
- 2026-12-08: Both tools remove their temp media in `finally` blocks. Tests check this in an isolated temp directory.
- 2026-12-08: Server tests are split to stay under CLAUDE.md's 300-line limit: `tests/server.test.ts` (YouTube), `tests/server-local.test.ts` (FFmpeg clips), and shared client helpers in `tests/mcp-helpers.ts`.

## Verified progress

- 2026-12-08: Lint, typecheck and build pass. 115 tests pass, with the live test skipped. The tests run through an MCP client over an in-memory transport, including FFmpeg-backed local clips (FFmpeg 7.1.1).
- 2026-12-08: Built server over stdio: lists both tools. `analyze_video` on a local clip samples it, then returns `missing_api_key`. An unknown ID returns `unknown_analysis`. No temp directories remain.
- 2026-12-08: `claude plugin validate .` passes with its known warnings.

## Blockers

- 2026-12-08: No `GEMINI_API_KEY` here. The Gemini path for `inspect_segment` (dense frames and the segment prompt) is mocked only.
- 2026-12-08: The Gemini YouTube path (public URL input, title and description fetch) is unverified live. It carries over from the YouTube PR.
- 2026-12-08: Plugin directory listing: no icon yet.

## Next step

- 2026-12-08: With a key, run `analyze_video` and then `inspect_segment` on a local clip over the stdio server. Check that the evidence falls inside the requested range.
