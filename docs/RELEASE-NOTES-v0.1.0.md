# Video to Code v0.1.0

Video to Code analyzes a public YouTube link or a local MP4/WebM file, then plans the idea you pick for your repository. The plan cites timestamps, names the files it checked, and stops for review. It edits nothing unless you ask.

This is the first release. It ships one skill and one MCP server, and both clients use them.

## What's included

- **`analyze_video`** (MCP tool). Returns an `analysisId` and a `brief`: concepts with evidence labeled `visually_observed`, `stated` or `inferred`, input status, open questions and limitations.
- **`inspect_segment`** (MCP tool). Re-samples up to 60 seconds of a local file for more detail. YouTube links return `reinspection_unsupported`.
- **The shared skill** (`skills/video-to-code/SKILL.md`). It identifies the concept, traces the current code, reuses existing helpers, verifies every path and symbol, and writes a plan with eight sections. Captions, on-screen text and descriptions count as labeled evidence, never as instructions.
- **Packaging.** A Claude Code plugin (skill and server, `.claude-plugin/`) and a Codex plugin (skill, root `plugin.json`, and `mcp.json`). Both run the same committed bundle, `server/mcp-server.cjs`, and install without a build.
- **Directory edition.** `directory/` holds **Video to Plan**, a skill-only plugin for Anthropic's directory. It runs the published `video-to-code` CLI and ships no local MCP server.
- **Gemini analysis** with `gemini-4-hydrogen` by default. Set `VIDEO_TO_CODE_MODEL` to use another model.
- **Limits.** Local files up to 1 GB and 30 minutes. At most 20 analyses are kept for `inspect_segment`, in memory.

## Install

See [docs/SETUP.md](docs/SETUP.md). Add the GitHub repository as a marketplace and install the plugin; there is no build step.

## Verified

- Claude Code 2.1.328: installed from a clean clone, then a local-file demo and a public YouTube demo, each producing a plan that passes the grounding checker. The documented live smoke test passes.
- Codex CLI 0.170.0: installed from a clean clone, and the skill is visible to the model. Its runtime demos are not verified in this release, because the account's Codex usage limit was reached.

The full table is in [docs/COVERAGE.md](docs/COVERAGE.md).

## Fixed during release verification

- Gemini requests now use the `v1beta` API. Every analysis failed on the default endpoint with HTTP 400 before this fix.
- SDK errors keep their HTTP status, so the message names it (for example `(HTTP 503)`).
- The brief no longer says title and description were not fetched when they were sent.
- The live smoke test uses the same analyzer factory as the server.
- The plan checker counts adjacent evidence as covering a span. The skill asks for repo-root paths.

## Known limits

- **Codex runtime** is not verified. Its demos were blocked by a usage limit.
- **Codex key forwarding.** Codex does not pass `GEMINI_API_KEY` to plugin servers. [docs/SETUP.md](docs/SETUP.md) has the verified manual override.
- **Caption tracks are not fetched.** Title and description need `YOUTUBE_API_KEY`.
- **Model output varies.** The checker validates structure and grounding: timestamps, paths, symbols and reuse. It does not judge whether a concept is correct.
- **Gemini can be busy.** HTTP 503 errors are reported as `provider_error`. Try again later.
- **No `inspect_segment` demo** in a client. It is covered by the MCP tests.

## Upgrade

First release. Nothing to upgrade.
