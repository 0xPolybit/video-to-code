# Video to Code v0.2.0

Video to Code analyzes a public YouTube link or a local MP4/WebM file, then plans the idea you pick for your repository. The plan cites timestamps, names the files it checked, and stops for review. It edits nothing unless you ask.

This release makes both plugins install from GitHub without a build, adds a skill-only edition for Anthropic's plugin directory, and packages the CLI for npm.

## What's included

- **`analyze_video`** (MCP tool): returns a brief of concepts with evidence labeled `visually_observed`, `stated` or `inferred`, input status, open questions and limitations.
- **`inspect_segment`** (MCP tool): re-samples up to 60 seconds of a local file. YouTube links return `reinspection_unsupported`.
- **The shared skill** (`skills/video-to-code/SKILL.md`): traces one concept through the repository and writes a plan with eight sections. It ends at the plan.
- **Plugins without a build**: `server/mcp-server.cjs` is a committed, unminified bundle of the MCP server. Both plugins start it directly, so installing needs no pnpm or `node_modules`. CI fails if the bundle is stale.
- **Directory edition**: `directory/` holds `video-to-plan`, a skill-only plugin that runs the npm CLI. It ships no local MCP server or scripts, matching the directory rules for unverified organizations.
- **CLI on npm**: `video-to-code@0.2.0` contains the compiled CLI in `dist/`. Run `video-to-code analyze <video> --goal <text>`.

## Install

See [docs/SETUP.md](docs/SETUP.md). Claude Code and Codex install with one marketplace line each; the directory edition installs from the repository marketplace or from Anthropic's directory once listed.

## Verified

- Claude Code 2.1.328: installs the repository plugin, reports the MCP server connected, and loads one skill and one server. The v0.1.0 local-file and YouTube demos produced grounded plans.
- Codex CLI 0.170.0: installs the plugin, lists its skill, and configures the bundled server. The runtime demos are still unverified. The manual `codex mcp add --env` override forwards the Gemini key.
- Directory edition: `claude plugin validate --profile directory directory` passes, and the plugin installs from the repository marketplace with no MCP servers. npm packaging installs and runs the mock analyzer.
- CI: lint, typecheck, tests, build, bundle freshness, fixture tests and the mock CLI smoke test pass on Node 22 and 24.

## Known limits

- **Codex key forwarding.** Codex does not pass `GEMINI_API_KEY` to plugin servers. [docs/SETUP.md](docs/SETUP.md) has the manual override.
- **Codex runtime demos** are not verified.
- **The directory edition runs the CLI from npm**, so it needs Node.js 22.12 or later and the `video-to-code@0.2.0` package. Local files also need FFmpeg.
- **Caption tracks** are not fetched. Title and description need `YOUTUBE_API_KEY`.
- **Model output varies.** The checker validates structure and grounding, not whether a concept is correct.

## Upgrade

Update the plugin from the marketplace with `claude plugin update video-to-code@video-to-code` or `codex plugin marketplace upgrade`, then run `codex mcp list` and update the manual key override path if the version folder changed.
