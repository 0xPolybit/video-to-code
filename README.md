# video-to-code

A Claude Code and Codex plugin that turns videos into codebase-specific implementation plans backed by timestamped evidence.

## The workflow

1. **Pick a video.** Give a public YouTube link, or a local `.mp4` or `.webm` file. Optionally name the idea you want to explore.
2. **Analyze it.** Gemini watches the video and returns concepts. Each concept cites timestamps in seconds, and each piece of evidence is labeled `visually_observed`, `stated` (said or written) or `inferred`. Open questions list what the video leaves unresolved.
3. **Map one concept to your repo.** Your coding client traces the concept through the current repository, checks every path and symbol it names, and writes a plan with the video timestamps, what to reuse, ordered changes, acceptance criteria, tests and open questions. `tests/fixtures/planning/plan.md` is a worked example on a small repo.
4. **Review the plan.** The workflow stops there. Your repo changes only when you explicitly ask for an implementation.

The `video-to-code` CLI runs steps 1 and 2 on its own. Claude Code and Codex run all four steps through the `analyze_video` tool and the shared skill.

## Requirements

- Node.js 22.12 or later, and pnpm.
- FFmpeg, with `ffmpeg` and `ffprobe` on PATH, for local `.mp4` and `.webm` files.
- For real analysis, a Gemini API key in `GEMINI_API_KEY` (or `GOOGLE_API_KEY`). The mock analyzer needs no key.
- Optional: `YOUTUBE_API_KEY`, a YouTube Data API v3 key. With it, a YouTube link also sends its title and description. Without it, they are reported as not fetched.

## Build

```sh
pnpm install
pnpm build
```

The CLI and the MCP server both run from `dist/`, so build before you use either. `dist/` is not committed.

## Try it without an API key

```sh
node dist/cli/main.js analyze "https://youtu.be/aBcDeFgHiJk" --analyzer mock --goal "debounced search input"
```

The mock analyzer returns fixed output and says so. It reads no video. Use it to see the result shape, or in CI:

```text
Analyzer: mock (no media was read; fixed example output)
Source:   youtube aBcDeFgHiJk
Goal:     debounced search input
...
Limitations
- Caption tracks were not fetched.
- Mock analyzer: no frames, audio or speech were analyzed.
```

## Analyze a real video

```sh
export GEMINI_API_KEY=your-key            # POSIX shell
node dist/cli/main.js analyze "https://www.youtube.com/watch?v=..." --goal "debounced search input"
node dist/cli/main.js analyze ./demo.webm --json
```

`--json` prints the full result for other tools. Exit codes: `0` success, `1` analysis error (the error code is printed, for example `missing_api_key`), `2` usage error.

## Evidence format

Every result has the same shape, defined in `src/analysis/schema.ts`:

- `source` and `inputs`: what was analyzed, and whether each input was sent to the model or not fetched.
- `transcript` (speech segments) and `references` (frame or clip IDs), with times in seconds.
- `concepts`, each with `evidence`. An evidence item has a `sourceType`, a `label`, a `timeRange` in seconds (null for title and description), and `refs` to segments or references.
- `openQuestions`: what the video leaves unresolved, such as narration that no frame shows.

`frames` evidence is `visually_observed`. `on_screen_text`, `speech`, `captions`, `title` and `description` are `stated`. `inference` is `inferred`.

## Use it from Claude Code or Codex

Both clients load the same skill and MCP server from a local build. Build first (`pnpm install --frozen-lockfile && pnpm build`), then:

Claude Code (verified end to end):

```sh
claude plugin marketplace add /path/to/video-to-code
claude plugin install video-to-code@video-to-code
```

Codex CLI (plugin install verified; runtime demos not yet, see [docs/COVERAGE.md](docs/COVERAGE.md)):

```sh
codex plugin marketplace add /path/to/video-to-code
codex plugin add video-to-code@video-to-code
```

Full steps, the demos and troubleshooting are in [docs/SETUP.md](docs/SETUP.md). Then ask your client, for example: "Use the video-to-code skill on https://www.youtube.com/watch?v=0hmQLOo5Z_0 and plan its debounced search idea for this repo."

Release notes are in [docs/RELEASE-NOTES-v0.1.0.md](docs/RELEASE-NOTES-v0.1.0.md). Sample plans are in [docs/examples/](docs/examples/).

## MCP tools

- `analyze_video` takes a YouTube link or a local file. It returns an `analysisId` and a `brief`: concepts with evidence labels, inputs, open questions and limitations. Earlier versions returned the brief at the top level.
- `inspect_segment` takes an `analysisId` and a range of at most 60 seconds. For a local file it re-samples that range densely and returns detailed evidence. YouTube links return `reinspection_unsupported`.

The server keeps the 20 most recent analyses in memory, so an older `analysisId` returns `unknown_analysis`. Analysis IDs last only as long as the server session. Temporary media is removed after each call.

## Inputs and limits

- Accepted: public `https://` YouTube links (youtube.com, m.youtube.com, youtu.be, shorts) and absolute paths to local `.mp4` or `.webm` files up to 1 GB and 30 minutes long (`media_too_long` above that).
- Analyzed: for YouTube, the video itself. For local files, FFmpeg samples a frame every few seconds, plus a frame every 0.5 seconds in up to 8 fast-change windows, and extracts the audio track when there is one. Caption tracks are not fetched. With `YOUTUBE_API_KEY`, a YouTube link's title and description are sent too.
- The result lists the sampling limits, and marks speech `unavailable` when a local file has no audio track.
- Gemini analyzes only public YouTube videos. With `YOUTUBE_API_KEY` set, a private or removed link fails early with `youtube_unavailable`. An unlisted link can pass the lookup and still fail inside Gemini with `provider_error`. A provider limit fails with `provider_limit`. For any of these, use a local `.mp4` or `.webm` copy instead.
- For any absolute `.mp4` or `.webm` path passed to the tool, the sampled frames and audio are sent to Gemini. The whole file is not uploaded.
- First release: YouTube and local MP4/WebM only. Instagram, X and long-video analysis come later.
- The Gemini YouTube feature is in preview. The default model ID comes from the Gemini docs examples and has not been run live. Set `VIDEO_TO_CODE_MODEL` to use another model.
- Marketplace install from GitHub does not work yet, because `dist/` is not committed. Build locally first.

## Development

```sh
pnpm install
pnpm lint        # Biome: lint and format check
pnpm typecheck   # TypeScript, no emit
pnpm test        # Vitest; the Gemini SDK is mocked, so no network
pnpm build       # emits dist/
```

CI (`.github/workflows/ci.yml`) runs these on Node 22 and 24, then runs the built CLI with the mock analyzer. It uses no secrets.

The only live smoke test (`tests/live/gemini.live.test.ts`) sends a public YouTube example to Gemini. It uses your quota, so it runs only on request (POSIX shell):

```sh
VIDEO_TO_CODE_LIVE=1 GEMINI_API_KEY=your-key pnpm test tests/live
```

## Layout

- `src/sources/`: source adapters. One file per source (YouTube, local files), and `index.ts` runs them in order. A new source is one adapter file plus one line in `index.ts`.
- `src/analysis/`: media analysis. The `VideoAnalyzer` interface, the Gemini analyzer, the mock analyzer, and the result schema.
- `src/mcp/`: the MCP server, with one read-only tool, `analyze_video`.
- `src/cli/`: the `video-to-code` command.
- `src/skill/`: the contract that the shared skill and the server share (tool name, skill path).
- `skills/video-to-code/SKILL.md`: the shared skill, loaded by both clients.
- `.claude-plugin/`, `.codex-plugin/`, `.agents/plugins/`, `mcp.json`: client packaging. `mcp.json` is the Codex MCP server entry.
- `docs/`: setup, coverage, release notes and sample plans.
