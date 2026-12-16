# Setup

This guide installs Video to Code 0.1.0 in Claude Code and Codex, then runs two demos. The results are in [COVERAGE.md](COVERAGE.md). Claude Code was verified end to end, including installation straight from GitHub. Codex is verified for install, and its runtime demos were blocked by a usage limit.

> **Directory edition:** Anthropic's plugin directory lists **Video to Plan**, a skill-only edition in [`directory/`](../directory/README.md). It runs the published `video-to-code` CLI and ships no local MCP server, because the directory accepts local servers only from verified organizations. The rest of this guide covers the full GitHub plugin.

## Requirements

- Node.js 22.12 or later. You do not need pnpm or a local build to install the plugin.
- FFmpeg and `ffprobe` on PATH, for local `.mp4` and `.webm` files.
- A Gemini API key from Google AI Studio, set as `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) in the environment that starts the client.
- Optional: `YOUTUBE_API_KEY`, a YouTube Data API v3 key. With it, a YouTube link also sends its title and description.

Keep keys out of the repo. Put them in your shell profile or a secret store.

## 1. Claude Code

Verified with Claude Code 2.1.328. The public repository is also the marketplace, and the plugin ships a bundled server, so no build is needed:

```sh
claude plugin marketplace add 0xPolybit/video-to-code && claude plugin install video-to-code@video-to-code
```

`claude plugin list` should show `video-to-code@video-to-code: enabled`.

The plugin adds one skill (`video-to-code`) and one MCP server. The server runs `server/mcp-server.cjs` from the plugin folder. Start Claude Code with your key in its environment:

```sh
export GEMINI_API_KEY=YOUR_API_KEY    # POSIX shell
claude
```

In PowerShell:

```powershell
$env:GEMINI_API_KEY = "YOUR_API_KEY"
claude
```

Then ask:

> Use the video-to-code skill on /absolute/path/to/clip.webm. My idea: debounce the search box so it runs one query after typing pauses. Plan it for this repo, then stop at the plan.

Claude Code calls `analyze_video` through the plugin's server, reads the repo, and writes the plan. It stops there. It edits nothing unless you ask.

For non-interactive runs (`claude -p`), allow the plugin's tools by their plugin-scoped names: `mcp__plugin_video-to-code_video-to-code__analyze_video` and `mcp__plugin_video-to-code_video-to-code__inspect_segment`.

To remove it:

```sh
claude plugin uninstall video-to-code@video-to-code
claude plugin marketplace remove video-to-code
```

## 2. Codex CLI

Install checks were run with Codex CLI 0.170.0:

```sh
codex plugin marketplace add 0xPolybit/video-to-code && codex plugin add video-to-code@video-to-code
```

`codex plugin list` should show `video-to-code` as installed.

The Codex plugin carries the same skill and the same bundled server. `codex mcp list` shows the plugin's `video-to-code` server with its command, arguments and working directory.

**Known gap in 0.1.0:** Codex starts plugin MCP servers with a limited environment and does not forward `GEMINI_API_KEY`. `codex mcp list` shows only `PLUGIN_DATA` and `PLUGIN_ROOT` in the server's environment. `analyze_video` therefore returns `missing_api_key`. A manual entry with an explicit environment replaces the plugin's entry of the same name:

```sh
# The version folder is the plugin version; after an update, use the new one.
codex mcp add video-to-code \
  --env GEMINI_API_KEY="$GEMINI_API_KEY" \
  -- node "$HOME/.codex/plugins/cache/video-to-code/video-to-code/0.1.0/server/mcp-server.cjs"
codex mcp list
```

The Codex runtime demos are not verified in this release, because the account hit its usage limit. See [COVERAGE.md](COVERAGE.md).

## 3. Demo: a local file

The local demo uses a generated 12-second WebM of a search box. The query text types in, the old results stay, and new results appear after a pause. The demo repo is `tests/fixtures/planning/repo`, a small JavaScript project with an existing `debounce` helper.

Make the clip with FFmpeg:

```sh
ffmpeg -v error -y -f lavfi -i "color=c=white:size=640x360:rate=10:duration=12" \
  -vf "$(tr -d '\n' < docs/examples/search-demo-filter.txt)" \
  -an -c:v libvpx -b:v 400k search-demo.webm
```

The filter file uses a Windows font path, `C\:/Windows/Fonts/arial.ttf`. On macOS or Linux, change `fontfile` to a font on your system.

Then, from inside the repo, ask Claude Code:

> Use the video-to-code skill on /absolute/path/to/search-demo.webm. My idea: debounce the search box so it runs one query after typing pauses. Plan it for this repo, then stop at the plan.

The output should have the same shape as [examples/plan-local-file.md](examples/plan-local-file.md).

## 4. Demo: a public YouTube link

From the same repo, ask:

> Use the video-to-code skill on https://www.youtube.com/watch?v=0hmQLOo5Z_0. My idea: debounce the search box so it runs one query after typing pauses. Plan it for this repo, then stop at the plan.

Without `YOUTUBE_API_KEY`, the plan reports title and description as not fetched. The output should have the same shape as [examples/plan-youtube.md](examples/plan-youtube.md).

## 5. If something fails

| Error | What to do |
| --- | --- |
| `missing_api_key` | The client started without `GEMINI_API_KEY`. Export it, then restart the client. |
| `provider_error (HTTP 400)` | Gemini rejected the request. For a YouTube link, check that the video is public. |
| `provider_error (HTTP 503)` | Gemini is busy. Try again later. |
| `provider_limit` | Your Gemini quota is used up. |
| `youtube_unavailable` | The video is private, removed or not found. Use a local copy you may share. |
| `ffmpeg_missing` | Install FFmpeg, and make sure `ffmpeg` and `ffprobe` are on PATH. |
| The tools are missing | Run `claude plugin list` or `codex plugin list`, and check that the plugin is enabled. |

`claude plugin validate --profile directory` passes. Plain `claude plugin validate --strict` still reports one warning: `CLAUDE.md` at the repository root is development context, and the plugin does not load it. The shipped instructions live in `skills/video-to-code/SKILL.md`.
