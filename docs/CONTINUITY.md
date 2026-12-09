# Continuity

Keep under 80 lines. Dated entries only. No raw logs.

## Goal

- 2026-12-09: Polish the plugin for Anthropic's directory, then submit. Make installs work without a build, add the directory metadata, and credit the sponsor.
- 2026-12-08: Package and release v0.1.0 for Claude Code and Codex. Both load one skill and one MCP server.

## Decisions

- 2026-12-09: Commit an unminified esbuild bundle at `server/mcp-server.cjs`. Both manifests start it, so installs need no pnpm or `node_modules`. CI fails when the bundle is stale.
- 2026-12-09: Add a root `plugin.json`, because Codex does not read `mcp.json` without it. Codex also copies the plugin, so pnpm's symlinked `node_modules` would not survive.
- 2026-12-09: Codex does not forward `GEMINI_API_KEY` to plugin servers. Document the verified `codex mcp add --env` override instead of changing where the key is read.
- 2026-12-09: Add `icon`, `displayName`, `homepage`, `documentationUrl` and `supportUrl` to the Claude manifest for the directory listing. Keep `CLAUDE.md`; `--profile directory` passes, and `--strict` flags only that development file.
- 2026-12-09: The sponsor is Octran Technologies. Ship light and dark logo variants and link the mark to https://octran.tech.
- 2026-12-08: The Claude manifest lists both Google hosts the server calls. The Gemini client uses `apiVersion: v1beta`.
- 2026-12-08: No tag or GitHub release until the user approves. The docs name v0.1.0 as a future tag.

## Verified progress

- 2026-12-09: `pnpm lint`, `pnpm typecheck`, `pnpm test` pass: 133 tests, 1 live test skipped.
- 2026-12-09: `server/mcp-server.cjs` starts from a folder without `node_modules` and lists `analyze_video` and `inspect_segment` (manual check plus `tests/bundle.test.ts`).
- 2026-12-09: Claude Code 2.1.328 installs the plugin from the working tree; `claude mcp list` reports the server connected.
- 2026-12-09: Codex CLI 0.170.0 installs in an isolated `CODEX_HOME`; `codex mcp list` shows the plugin server with the bundle. `codex mcp add --env` replaces it and passes the key.
- 2026-12-08: Claude Code demos (local file and YouTube) produced valid briefs and plans that pass the grounding checker. The live smoke test passed.
- 2026-12-08: Codex installed from a clean clone and the skill was visible to the model.

## Blockers

- 2026-12-09: Codex runtime demos are still blocked by the usage limit, reset Dec 10, 2026 1:38 PM.
- 2026-12-09: The committed bundle is 2.8 MB, over the directory's 256 KiB reviewer-hold threshold. It is unminified and the source is committed, so the scan can read it.
- 2026-12-08: Codex key forwarding to plugin MCP servers is unsupported in 0.1.0; the docs carry the manual override.

## Next step

- 2026-12-09: Push `polish/plugin-directory`, open the PR to `main`, and retest the GitHub shorthand install after merge. Then submit at claude.ai/directory/manage and run the portal validation.
