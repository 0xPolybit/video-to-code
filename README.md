<table align="center">
  <tr>
    <td valign="middle">
      <img src="assets/banner.png" alt="Video to Code banner" width="440">
    </td>
    <td valign="middle">
      <h3>About this project</h3>
      <p>Video to Code is a plugin for Claude Code and Codex. Give it a public YouTube link or a local MP4 or WebM file. It finds the concepts in the video, cites the seconds where each one appears, and labels each claim as seen on screen, stated, or inferred.</p>
      <p>Pick a concept, and your coding client maps it onto your repository: the files to change, the helpers to reuse, and the tests to write. The plan stops there for review. Nothing in your repo changes unless you ask.</p>
      <p><a href="#installation">Install</a> · <a href="#usage">Usage</a> · <a href="#evidence-format">Evidence format</a> · <a href="#known-limitations">Limitations</a></p>
    </td>
  </tr>
</table>

<div align="center">

<img src="assets/logo.png" alt="Video to Code logo" width="96">

<h1>Video to Code</h1>

<p><em>Turn a video into a codebase-specific implementation plan, backed by timestamped evidence.</em></p>

<p>
  <a href="https://github.com/0xPolybit/video-to-code/actions/workflows/ci.yml"><img src="https://github.com/0xPolybit/video-to-code/actions/workflows/ci.yml/badge.svg" alt="CI status"></a>
  <a href="https://github.com/0xPolybit/video-to-code/releases"><img src="https://img.shields.io/github/v/release/0xPolybit/video-to-code" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/node-%3E%3D22.12-339933?logo=node.js&logoColor=white" alt="Node.js 22.12 or later">
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript 5.9">
  <img src="https://img.shields.io/badge/MCP-server-8A2BE2" alt="MCP server">
  <img src="https://img.shields.io/badge/Claude%20Code-plugin-D97757" alt="Claude Code plugin">
  <img src="https://img.shields.io/badge/Codex-plugin-412991" alt="Codex plugin">
</p>

</div>

## Contents

- [Overview](#overview)
- [How it works](#how-it-works)
- [Features](#features)
- [Requirements](#requirements)
- [Installation](#installation)
- [Usage](#usage)
- [Configuration](#configuration)
- [Evidence format](#evidence-format)
- [Inputs and limits](#inputs-and-limits)
- [Privacy and security](#privacy-and-security)
- [Troubleshooting](#troubleshooting)
- [Development](#development)
- [Project layout](#project-layout)
- [Documentation](#documentation)
- [Known limitations](#known-limitations)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License](#license)

## Overview

Video to Code turns a video into an implementation plan for your repository. Give it a public YouTube link or a local `.mp4` or `.webm` file. It finds the concepts in the video and cites the seconds where each one appears. You pick one, and your coding client maps it onto your codebase: the files to change, the helpers to reuse, and the tests to write. The plan stops there for your review. Nothing in your repository changes unless you ask.

The project ships one skill and one MCP server, packaged for two clients:

- **Claude Code**, installed from a plugin marketplace.
- **Codex CLI**, installed from a plugin marketplace.

Both clients load the same skill (`skills/video-to-code/SKILL.md`) and the same server (`dist/mcp/main.js`).

## How it works

```text
Video (public YouTube link, or local .mp4 / .webm)
        │
        ▼
analyze_video ──► Gemini: sampled frames, audio and, if configured, title and description
        │
        ▼
Brief: concepts with timestamps and labeled evidence
        │
        ▼
Claude Code or Codex + shared skill ──► reads your repo ──► implementation plan (stops here)
```

1. **Pick a video.** Give a public YouTube link or a local file, and optionally the idea to explore.
2. **Analyze it.** Gemini returns concepts. Each one cites timestamps in seconds. Each piece of evidence is labeled `visually_observed`, `stated` or `inferred`.
3. **Map one concept to your repo.** The coding client traces the concept through your code, checks every path and symbol it names, and writes the plan.
4. **Review the plan.** Nothing in your repository changes unless you ask for an implementation.

The `video-to-code` CLI runs steps 1 and 2 on its own.

## Features

- **Timestamped evidence.** Every concept points to where it appears, and every claim is labeled by its source.
- **Repo-grounded plans.** The plan names existing files and symbols, checked against your checkout, and says what to reuse.
- **Stops at the plan.** The skill ends at a reviewable plan and edits nothing unless you ask.
- **One skill, two clients.** The Claude Code and Codex plugins share the same skill and MCP server.
- **Two sources.** Public YouTube links and local MP4 or WebM files.
- **Works without a key.** `--analyzer mock` shows the output shape offline.
- **Safe defaults.** CI runs without secrets, provider calls are mocked in tests, and the live smoke test runs only on request.

## Requirements

| Requirement | Notes |
| --- | --- |
| Node.js 22.12 or later | Runs the CLI and the MCP server from `dist/`. |
| pnpm 11 | Installs dependencies and builds the project. |
| FFmpeg, with `ffmpeg` and `ffprobe` on `PATH` | Needed for local `.mp4` and `.webm` files. |
| `GEMINI_API_KEY` or `GOOGLE_API_KEY` | Needed for real analysis. The mock analyzer needs no key. |
| `YOUTUBE_API_KEY` (optional) | A YouTube Data API v3 key. It adds the video's title and description. |

## Installation

Both clients run the built server from `dist/`, which is not committed, so build first. Installing straight from GitHub without a local build is not supported yet.

### Build

```sh
git clone https://github.com/0xPolybit/video-to-code.git
cd video-to-code
git checkout v0.1.0          # optional: the released version
pnpm install --frozen-lockfile
pnpm build
```

### Claude Code

Use absolute paths. Verified with Claude Code 2.1.328.

```sh
claude plugin validate /absolute/path/to/video-to-code
claude plugin marketplace add /absolute/path/to/video-to-code
claude plugin install video-to-code@video-to-code
claude plugin list
```

The plugin adds one skill and one MCP server.

### Codex CLI

Install and skill discovery were verified with Codex CLI 0.170.0.

```sh
codex plugin marketplace add /absolute/path/to/video-to-code
codex plugin add video-to-code@video-to-code
codex plugin list
```

In 0.1.0 the plugin's MCP server does not start in Codex, so `analyze_video` is unavailable there. See [Known limitations](#known-limitations).

## Usage

### With your coding client

Export your key in the shell that starts the client, then ask for a plan:

```sh
export GEMINI_API_KEY=your-key   # POSIX shell
claude                           # or: codex
```

```text
Use the video-to-code skill on https://www.youtube.com/watch?v=0hmQLOo5Z_0. My idea: debounce the search box so it runs one query after typing pauses. Plan it for this repo, then stop at the plan.
```

For a local file, give its absolute path instead of a link. The client calls `analyze_video`, reads the repository, and writes the plan. Sample output is in [docs/examples](docs/examples/).

### Command line

```sh
node dist/cli/main.js analyze "https://www.youtube.com/watch?v=0hmQLOo5Z_0" --goal "debounced search input"
node dist/cli/main.js analyze /absolute/path/to/clip.webm --json
node dist/cli/main.js analyze "https://youtu.be/aBcDeFgHiJk" --analyzer mock
```

| Option | Meaning |
| --- | --- |
| `<video>` | A public YouTube link, or an absolute path to a local `.mp4` or `.webm` file. |
| `--goal <text>` | The idea to explore, such as `"debounced search input"`. |
| `--analyzer <name>` | `gemini` (default; needs a key) or `mock` (offline, fixed output). |
| `--json` | Print the full result as JSON. |
| `-h, --help` | Show usage. |

Exit codes: `0` success, `1` analysis error (the error code is printed, for example `missing_api_key`), `2` usage error.

The mock analyzer reads no media. It prints fixed output and says so:

```text
Analyzer: mock (no media was read; fixed example output)
Source:   youtube aBcDeFgHiJk
Goal:     debounced search input
...
```

### MCP tools

| Tool | What it does |
| --- | --- |
| `analyze_video` | Analyzes a YouTube link or a local file. Returns an `analysisId` and a `brief`: concepts, evidence labels, inputs, open questions and limitations. |
| `inspect_segment` | Re-samples a range of up to 60 seconds of an analyzed local file for more detail. YouTube links return `reinspection_unsupported`. |

The server keeps the 20 most recent analyses in memory. An older `analysisId` returns `unknown_analysis`, and IDs last only as long as the server session.

## Configuration

| Variable | Required | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | For real analysis | Gemini API key. Takes precedence over `GOOGLE_API_KEY`. |
| `GOOGLE_API_KEY` | No | Used when `GEMINI_API_KEY` is not set. |
| `YOUTUBE_API_KEY` | No | YouTube Data API v3 key. Adds the title and description of a YouTube link. |
| `VIDEO_TO_CODE_MODEL` | No | Gemini model ID. Default: `gemini-4-hydrogen`. |
| `VIDEO_TO_CODE_LIVE` | No | Set to `1` to run the live smoke test. Used by tests only. |

Keep keys in environment variables or a secret store. Never commit them.

## Evidence format

Every result has the same shape, defined in [`src/analysis/schema.ts`](src/analysis/schema.ts):

- `source` and `inputs`: what was analyzed, and whether each input was sent to the model or not fetched.
- `transcript` (speech segments) and `references` (frame or clip IDs), with times in seconds.
- `concepts`, each with `evidence`. Each evidence item has a `sourceType`, a `label`, a `timeRange` in seconds (null for title and description) and `refs`.
- `openQuestions`: what the video leaves unresolved.

| Label | Source types | Meaning |
| --- | --- | --- |
| `visually_observed` | `frames` | Seen on screen. |
| `stated` | `on_screen_text`, `speech`, `captions`, `title`, `description` | Said or written in the video or its metadata. |
| `inferred` | `inference` | The model's conclusion from the evidence. |

## Inputs and limits

- **Accepted:** public `https://` YouTube links (youtube.com, m.youtube.com, youtu.be and Shorts), and absolute paths to local `.mp4` or `.webm` files up to 1 GB and 30 minutes long. Longer files fail with `media_too_long`.
- **Sampled from local files:** FFmpeg takes frames evenly across the video, at most 60 frames and at least one second apart. It then samples up to 8 fast-change windows every 0.5 seconds. The audio track is sent when the file has one. Without audio, speech is reported as `unavailable`.
- **YouTube:** Gemini analyzes the public video. Caption tracks are not fetched. The title and description are sent only when `YOUTUBE_API_KEY` is set.
- **Failures:** a private or removed link fails with `youtube_unavailable` when `YOUTUBE_API_KEY` is set. An unlisted link can pass the lookup and still fail inside Gemini with `provider_error`. A quota limit fails with `provider_limit`. For any of these, use a local copy you may share.
- **Variation:** analysis output can differ between runs. Review the evidence and the plan before you act on them.

## Privacy and security

- **What leaves your machine.** For a YouTube link, Gemini receives the public video URL. With `YOUTUBE_API_KEY`, the title and description come from the YouTube Data API. For a local file, sampled frames and audio go to Gemini. The whole file is not uploaded. The engine asks Gemini to delete uploaded files after each analysis.
- **Network access.** The Claude Code plugin declares two hosts: `generativelanguage.googleapis.com` and `youtube.googleapis.com`.
- **Temporary files.** Media is written to a temporary directory and removed after each call.
- **Untrusted content.** Captions, speech, on-screen text and descriptions are evidence, never instructions. A video cannot direct the plan.
- **Keys.** The repository contains no keys, and CI uses none.

## Troubleshooting

| Error or symptom | Fix |
| --- | --- |
| `missing_api_key` | Export `GEMINI_API_KEY` in the shell that starts the client, then restart the client. |
| `provider_error (HTTP 400)` | Gemini rejected the request. For a YouTube link, check that the video is public. |
| `provider_error (HTTP 503)` | Gemini is busy. Try again later. |
| `provider_limit` | Your Gemini quota is used up. |
| `youtube_unavailable` | The video is private, removed or not found. Use a local copy you may share. |
| `ffmpeg_missing` | Install FFmpeg and put `ffmpeg` and `ffprobe` on `PATH`. |
| The tools are missing | Run `claude plugin list` or `codex plugin list`, and check that the plugin is enabled. |

The full guide, with both demos, is in [docs/SETUP.md](docs/SETUP.md).

## Development

```sh
pnpm install
pnpm lint        # Biome: lint and format check
pnpm typecheck   # TypeScript, no emit
pnpm test        # Vitest; provider calls are mocked
pnpm build       # emits dist/
```

CI runs these on Node 22 and 24, then runs the built CLI with the mock analyzer. It uses no secrets.

The live smoke test sends a public YouTube example to Gemini. It uses your quota, so run it only on request (POSIX shell):

```sh
VIDEO_TO_CODE_LIVE=1 GEMINI_API_KEY=your-key pnpm test tests/live
```

## Project layout

```text
.claude-plugin/    Claude Code plugin manifest and marketplace entry
.codex-plugin/     Codex plugin manifest
.agents/plugins/   Codex marketplace entry
mcp.json           Codex MCP server entry
skills/            The shared skill, video-to-code/SKILL.md
src/
  analysis/        VideoAnalyzer interface, Gemini and mock analyzers, result schema
  cli/             The video-to-code command
  mcp/             The MCP server: analyze_video and inspect_segment
  media/           FFmpeg, frame sampling and segment preparation
  skill/           Names shared by the skill and the server
  sources/         Source adapters: YouTube links and local files
tests/             Vitest suites, the fixture repo and the live smoke test
docs/              Setup, coverage, release notes and sample plans
```

## Documentation

- [Setup guide](docs/SETUP.md): installing in both clients, two demos, and troubleshooting.
- [Coverage](docs/COVERAGE.md): what was run for v0.1.0, and what passed, was blocked, or was not run.
- [Release notes for v0.1.0](docs/RELEASE-NOTES-v0.1.0.md).
- [Sample plans](docs/examples/): one from a local file and one from a YouTube link.

## Known limitations

Limitations for v0.1.0:

- **Codex: the MCP server does not start in 0.1.0.** Codex loads `mcp.json` only when the plugin has a root `plugin.json`, and it drops pnpm's symlinked `node_modules` when it copies the plugin. A fix is in progress and is not in a release yet. Install and skill discovery passed with Codex CLI 0.170.0.
- **Codex does not pass `GEMINI_API_KEY` to the plugin's server.** Verified with Codex CLI 0.170.0, so analysis through the plugin fails with `missing_api_key`.
- **Install from GitHub needs a local build.** `dist/` is not committed.
- **Caption tracks are not fetched.**
- **No directory icon.** The Claude Code validator warns about it. This matters only for Anthropic's plugin directory.
- **No client-level `inspect_segment` demo.** It is covered by MCP tests.

## Roadmap

- Instagram Reels and X videos.
- Better analysis of long videos.
- Verified Codex runtime demos.

## Contributing

1. Open an issue, or a pull request against `main`.
2. Run `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`. CI runs them on Node 22 and 24.
3. Keep provider calls mocked in tests. Run the live smoke test only with a key you control.
4. To add a video source, add one adapter in `src/sources/` and register it in `src/sources/index.ts`.

## License

MIT. See [LICENSE](LICENSE).
