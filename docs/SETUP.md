# Setup

This guide installs Video to Code 0.1.0 in Claude Code and Codex, then runs two demos. The results are in [COVERAGE.md](COVERAGE.md). Claude Code was verified end to end. Codex is verified for install only.

## Requirements

- Node.js 22.12 or later, and pnpm 11.
- FFmpeg and `ffprobe` on PATH, for local `.mp4` and `.webm` files.
- A Gemini API key from Google AI Studio, set as `GEMINI_API_KEY` (or `GOOGLE_API_KEY`) in the environment that starts the client.
- Optional: `YOUTUBE_API_KEY`, a YouTube Data API v3 key. With it, a YouTube link also sends its title and description.

Keep keys out of the repo. Put them in your shell profile or a secret store.

## 1. Get a clean checkout and build it

```sh
git clone https://github.com/0xPolybit/video-to-code.git
cd video-to-code
git checkout v0.1.0          # once the v0.1.0 tag exists
pnpm install --frozen-lockfile
pnpm build
pnpm test                    # the live test is skipped unless you set a key
```

Both clients run the built server from `dist/`, so build before you install. `dist/` is not committed. Installing straight from GitHub without a local build does not work in 0.1.0.

## 2. Claude Code

Verified with Claude Code 2.1.328. Use absolute paths:

```sh
claude plugin validate /absolute/path/to/video-to-code
claude plugin marketplace add /absolute/path/to/video-to-code
claude plugin install video-to-code@video-to-code
claude plugin list           # video-to-code@video-to-code: enabled
```

The plugin adds one skill (`video-to-code`) and one MCP server. The server runs `dist/mcp/main.js` from the plugin folder. Start Claude Code with your key in its environment:

```sh
export GEMINI_API_KEY=your-key    # POSIX shell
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

## 3. Codex CLI

Install checks were run with Codex CLI 0.170.0:

```sh
codex plugin marketplace add /absolute/path/to/video-to-code
codex plugin add video-to-code@video-to-code
codex plugin list
```

The Codex plugin carries the same skill, and an `mcp.json` that starts the same server. Export your key, then run `codex` and make the same request as in Claude Code.

**Known gap in 0.1.0:** the server reads `GEMINI_API_KEY` from its environment, and Codex starts plugin MCP servers with a limited environment. We have not verified that the key reaches a plugin's server. If `analyze_video` returns `missing_api_key` with the variable set, Codex did not forward it. Codex documents `env_vars` for stdio MCP servers, but using that with a plugin server is unverified.

The Codex runtime demos are not verified in this release. See [COVERAGE.md](COVERAGE.md).

## 4. Demo: a local file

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

## 5. Demo: a public YouTube link

From the same repo, ask:

> Use the video-to-code skill on https://www.youtube.com/watch?v=0hmQLOo5Z_0. My idea: debounce the search box so it runs one query after typing pauses. Plan it for this repo, then stop at the plan.

Without `YOUTUBE_API_KEY`, the plan reports title and description as not fetched. The output should have the same shape as [examples/plan-youtube.md](examples/plan-youtube.md).

## 6. If something fails

| Error | What to do |
| --- | --- |
| `missing_api_key` | The client started without `GEMINI_API_KEY`. Export it, then restart the client. |
| `provider_error (HTTP 400)` | Gemini rejected the request. For a YouTube link, check that the video is public. |
| `provider_error (HTTP 503)` | Gemini is busy. Try again later. |
| `provider_limit` | Your Gemini quota is used up. |
| `youtube_unavailable` | The video is private, removed or not found. Use a local copy you may share. |
| `ffmpeg_missing` | Install FFmpeg, and make sure `ffmpeg` and `ffprobe` are on PATH. |
| The tools are missing | Run `claude plugin list` or `codex plugin list`, and check that the plugin is enabled. |

`claude plugin validate` passes with one warning in 0.1.0: the plugin has no directory icon. The warning matters only for submitting to Anthropic's plugin directory.
