<div align="center">

<img src="assets/demo.gif" alt="Demo: a video's timestamped evidence becomes a plan that names the repo files it checked" width="900">

<p><sub>Replay of a saved run, not a live recording. The full output is in <a href="docs/examples/plan-youtube.md">docs/examples/plan-youtube.md</a>.</sub></p>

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

<p>
  <a href="docs/examples/plan-youtube.md"><strong>Sample plan</strong></a> ·
  <a href="#installation">Install</a> ·
  <a href="#usage">Usage</a> ·
  <a href="CONTRIBUTING.md">Contributing</a>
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
- [Sponsor](#sponsor)
- [License](#license)

## Overview

Video to Code turns a video into an implementation plan for your repository. Give it a public YouTube link or a local `.mp4` or `.webm` file. It finds the concepts in the video and cites the seconds where each one appears. You pick one, and your coding client maps it onto your codebase: the files to change, the helpers to reuse, and the tests to write. The plan stops there for your review. Nothing in your repository changes unless you ask.

The project ships one skill and one MCP server, packaged for two clients:

- **Claude Code**, installed from a plugin marketplace.
- **Codex CLI**, installed from a plugin marketplace.

Both clients load the same skill (`skills/video-to-code/SKILL.md`) and the same bundled server (`server/mcp-server.cjs`).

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
| Node.js 22.12 or later | Runs the bundled MCP server and the CLI. |
| pnpm 11 | Development only: installs dependencies and rebuilds the project. |
| FFmpeg, with `ffmpeg` and `ffprobe` on `PATH` | Needed for local `.mp4` and `.webm` files. |
| `GEMINI_API_KEY` or `GOOGLE_API_KEY` | Needed for real analysis. The mock analyzer needs no key. |
| `YOUTUBE_API_KEY` (optional) | A YouTube Data API v3 key. It adds the video's title and description. |

## Installation

The plugin ships a bundled MCP server, so there is nothing to build and no `npm install` step. You need Node.js 22.12 or later. Both clients install straight from GitHub.

### Claude Code

Verified with Claude Code 2.1.328:

```sh
claude plugin marketplace add 0xPolybit/video-to-code && claude plugin install video-to-code@video-to-code
```

Run `claude plugin list` to confirm it is enabled. The plugin adds one skill and one MCP server. Start Claude Code with your Gemini key in its environment:

```sh
export GEMINI_API_KEY=YOUR_API_KEY   # POSIX shell
claude
```

In PowerShell:

```powershell
$env:GEMINI_API_KEY = "YOUR_API_KEY"
claude
```

### Codex CLI

Install checks were run with Codex CLI 0.170.0:

```sh
codex plugin marketplace add 0xPolybit/video-to-code && codex plugin add video-to-code@video-to-code
```

Run `codex plugin list` to confirm it is installed. Codex starts the same bundled server and loads the same skill. Codex does not forward `GEMINI_API_KEY` to a plugin's server, so analysis returns `missing_api_key` even when the variable is set. See [Codex key forwarding](#codex-key-forwarding).

### Codex key forwarding

Codex 0.170.0 starts plugin MCP servers with a limited environment. `codex mcp list` shows only `PLUGIN_DATA` and `PLUGIN_ROOT` for the plugin server, so `GEMINI_API_KEY` does not reach it. A manual entry with an explicit environment replaces the plugin's entry of the same name:

```sh
# Verified path layout; the version folder changes when the plugin version does.
codex mcp add video-to-code \
  --env GEMINI_API_KEY="$GEMINI_API_KEY" \
  -- node "$HOME/.codex/plugins/cache/video-to-code/video-to-code/0.2.0/server/mcp-server.cjs"
codex mcp list
```

Repeat the command after a plugin update if the version folder changed. The runtime demos are still unverified, because the account hit its usage limit.

### Directory edition

The repository includes **Video to Plan**, a skill-only edition in [`directory/`](directory/README.md) prepared for Anthropic's plugin directory. The directory accepts local MCP servers only from verified organizations, so this edition runs the `video-to-code` CLI from npm instead of shipping the server. Install it from this repository with `/plugin install video-to-plan --marketplace 0xPolybit/video-to-code`; the full plugin above remains the main GitHub install.

### Build from source

Development only. The committed bundle is the released server.

```sh
git clone https://github.com/0xPolybit/video-to-code.git
cd video-to-code
pnpm install --frozen-lockfile
pnpm build
```

## Usage

### With your coding client

Set your key in the shell that starts the client, then ask for a plan:

```sh
export GEMINI_API_KEY=YOUR_API_KEY   # POSIX shell
claude                           # or: codex
```

In PowerShell:

```powershell
$env:GEMINI_API_KEY = "YOUR_API_KEY"
claude  # or: codex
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
pnpm build       # emits dist/ and rebuilds server/mcp-server.cjs
```

CI runs these on Node 22 and 24, fails if the committed bundle differs from a fresh build, then runs the built CLI with the mock analyzer. It uses no secrets.

The committed `server/mcp-server.cjs` is an unminified esbuild bundle of `src/mcp/main.ts` and its dependencies. Source stays in `src/`; `pnpm build` regenerates the bundle.

The live smoke test sends a public YouTube example to Gemini. It uses your quota, so run it only on request (POSIX shell):

```sh
VIDEO_TO_CODE_LIVE=1 GEMINI_API_KEY=your-key pnpm test tests/live
```

### Publishing the CLI

The directory edition runs the npm package, so publish the version its skill pins:

```sh
pnpm build
npm publish --access public
```

`npm publish` runs the build again through `prepublishOnly`. The tarball contains `dist/`, the README and the license.

## Project layout

```text
.claude-plugin/    Claude Code plugin manifest and marketplace entry
.codex-plugin/     Codex plugin manifest
.agents/plugins/   Codex marketplace entry
plugin.json        Root manifest, which Codex needs before it loads mcp.json
mcp.json           Codex MCP server entry
server/            Committed single-file MCP server bundle
scripts/           Build scripts, including the server bundler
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
- [Coverage](docs/COVERAGE.md): what was run for the plugins and releases, and what passed, was blocked, or was not run.
- [Release notes for v0.2.0](docs/RELEASE-NOTES-v0.2.0.md).
- [Release notes for v0.1.0](docs/RELEASE-NOTES-v0.1.0.md).
- [Sample plans](docs/examples/): one from a local file and one from a YouTube link.

## Known limitations

Limitations for v0.2.0:

- **Codex does not pass `GEMINI_API_KEY` to the plugin's server.** Verified with Codex CLI 0.170.0, so analysis through the plugin fails with `missing_api_key`. See [Codex key forwarding](#codex-key-forwarding) for the workaround.
- **Codex runtime demos are not verified.** Installation and skill discovery passed; the Codex account hit its usage limit before the demos ran.
- **Caption tracks are not fetched.**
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

The full guide, with setup, good first issues and issue reporting, is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Sponsor

Video to Code is sponsored by [Octran Technologies](https://octran.tech).

<div align="center">
  <a href="https://octran.tech">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="assets/octran-logo-dark.png">
      <img src="assets/octran-logo-light.png" alt="Octran Technologies" width="128">
    </picture>
  </a>
</div>

## License

MIT. See [LICENSE](LICENSE).
