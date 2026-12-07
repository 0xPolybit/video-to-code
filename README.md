# video-to-code

A Claude Code and Codex plugin that turns videos into codebase-specific implementation plans backed by timestamped evidence.

Give it a public YouTube link or a local MP4 or WebM file, optionally with the idea you want to explore. Gemini analyzes the video and returns concepts with timestamps. Your coding client then inspects the current repository and writes a plan for review. It edits code only when you ask it to implement.

## Requirements

- Node.js 20 or later, and pnpm.
- A Gemini API key in `GEMINI_API_KEY` (or `GOOGLE_API_KEY`), exported in the shell that starts your coding client.

## Build

```sh
pnpm install
pnpm build
```

The plugin runs `dist/mcp/main.js`, so build before you install. `dist/` is not committed.

## Claude Code

```sh
claude plugin marketplace add /path/to/video-to-code
claude plugin install video-to-code@video-to-code
```

The plugin registers the `video-to-code` MCP server and the `video-to-code` skill.

## Codex

This plugin does not bundle its MCP server for Codex, so register the server once:

```sh
codex plugin marketplace add /path/to/video-to-code
codex plugin add video-to-code@video-to-code
codex mcp add video-to-code -- node /path/to/video-to-code/dist/mcp/main.js
```

## Use

Ask your coding client, for example: "Use video-to-code on https://youtu.be/... and plan its debounced search idea for this repo." The skill calls `analyze_video`, shows each concept with its evidence and timestamps, then writes the plan.

- Accepted inputs: public `https://` YouTube links (youtube.com, m.youtube.com, youtu.be, shorts) and absolute paths to local `.mp4` or `.webm` files up to 2 GB.
- Analyzed: video frames and audio. Titles, descriptions and caption tracks are not fetched, and the result says so.
- Private or unlisted YouTube videos cannot be analyzed. Use a local copy instead.
- Any absolute `.mp4` or `.webm` path your coding client passes to `analyze_video` is uploaded to Gemini. Only analyze files you intend to share with Gemini.

## Status and limits

- First release: YouTube and local MP4/WebM only. Instagram, X and long-video analysis are later releases.
- The Gemini YouTube feature is in preview and works only with public videos.
- The default model ID, `gemini-4-hydrogen`, comes from the Gemini docs examples and has not been run live. Set `VIDEO_TO_CODE_MODEL` to use another model.
- Marketplace install from GitHub is not supported yet, because `dist/` is not committed.

## Development

```sh
pnpm typecheck
pnpm test
pnpm build
```

Tests mock the Gemini SDK and make no network calls. The live smoke test calls Gemini and uses your quota, so it runs only when you opt in (POSIX shell):

```sh
VIDEO_TO_CODE_LIVE=1 GEMINI_API_KEY=... pnpm test tests/live
```

Layout: `src/engine/` (source checks, Gemini adapter, schemas), `src/mcp/` (the MCP server with one tool), `skills/video-to-code/SKILL.md` (shared by both clients), and the client manifests in `.claude-plugin/`, `.codex-plugin/` and `.agents/plugins/`.
