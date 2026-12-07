# Continuity

Keep this file under 80 lines. Dated entries only. No raw logs.

## Current goal

Ship the first working slice of video-to-code: one TypeScript analysis engine, one local MCP server
exposing `analyze_video`, one shared `skills/video-to-code/SKILL.md`, and Claude Code and Codex packaging.
The default workflow ends at a plan. Implementation needs an explicit request.

## Decisions

- 2026-12-08: Gemini is called through the Interactions API for both YouTube links and uploaded files.
  The Gemini video docs show this path. Their video pages do not show `generateContent` with a YouTube URL.
- 2026-12-08: JSON output is requested in the prompt and validated with Zod at the boundary. The docs show
  no schema-constrained JSON mode for video, so the SDK's `response_mime_type` is not used.
- 2026-12-08: MCP SDK v2 (`@modelcontextprotocol/server` 2.x, Zod 4). The v1 `sdk` package gets fixes only.
- 2026-12-08: The Claude MCP config is inline in `.claude-plugin/plugin.json`. A root `.mcp.json` is also
  loaded by Codex, which cannot expand `${CLAUDE_PLUGIN_ROOT}`, so there is no root `.mcp.json`.
- 2026-12-08: Codex MCP registration is manual (`codex mcp add`). Plugin-bundled stdio servers are not
  documented for Codex.
- 2026-12-08: FFmpeg is not used. MP4 and WebM go to Gemini unchanged.
- 2026-12-08: Titles, descriptions and caption tracks are not fetched. Coverage reports `not_fetched`.
- 2026-12-08: TypeScript 5.9 (7.0 is out but not adopted). pnpm 11 build scripts denied for `protobufjs`.

## Verified progress

- 2026-12-08: `pnpm typecheck`, `pnpm test` (41 pass; 1 live test skipped), `pnpm build` all pass.
- 2026-12-08: Built server over stdio: lists `analyze_video`; returns `invalid_source`, `file_not_found`
  and `missing_api_key` as tool errors. No network.
- 2026-12-08: `claude plugin validate .` passes. Warnings: CLAUDE.md at the plugin root; no icon (directory only).
- 2026-12-08: Claude Code in an isolated `CLAUDE_CONFIG_DIR`: marketplace add and install succeed.
  `claude mcp list` shows `plugin:video-to-code:video-to-code` as Connected.
- 2026-12-08: Codex in an isolated `CODEX_HOME`: marketplace add and install succeed, and the skill is in the
  installed plugin. After `.mcp.json` was removed, the plugin registers no MCP server.
  `codex mcp add` works with the built entry point.

## Blockers

- No `GEMINI_API_KEY` in this environment. The Gemini calls are mocked. The model ID
  `gemini-4-hydrogen` (from the docs examples) and prompt-based JSON are unverified live.
- Directory listing needs an icon and a longer README. The README is now longer; the icon is still missing.
- No linter is configured. CLAUDE.md asks for lint only once a lint script exists.

## Next step

With a real key, run `VIDEO_TO_CODE_LIVE=1 GEMINI_API_KEY=... pnpm test tests/live`. Then test one local
`.mp4` end to end, and confirm the model ID and the JSON output.
