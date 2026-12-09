# Continuity

Keep under 80 lines. Dated entries only. No raw logs.

## Goal

- 2026-12-10: Pass Anthropic's directory validation and submit. The directory rejects local MCP servers and scripts from unverified organizations, so ship a skill-only directory edition.
- 2026-12-08: Package and release v0.1.0 for Claude Code and Codex. Both load one skill and one MCP server.

## Decisions

- 2026-12-10: Submit `directory/` only, not the repository root. It holds a skill, README, license, `plugin.json` and the icon: no MCP server, scripts, lockfiles, `package.json`, tests or `CLAUDE.md`.
- 2026-12-10: The directory edition is `video-to-plan` / "Video to Plan". `video-to-code` is already a directory connector name, and `video-to-code-skill` is an existing plugin.
- 2026-12-10: The directory skill runs the published CLI with `npx --yes video-to-code@<version> analyze ... --json`. The full plugin at the repository root keeps the local MCP server for GitHub installs.
- 2026-12-10: The icon must live at `.claude-plugin/icon.png`; `plugin.json` names that path.
- 2026-12-09: Commit an unminified esbuild bundle at `server/mcp-server.cjs` for the GitHub plugin. CI fails when it is stale.
- 2026-12-09: Add a root `plugin.json`, because Codex does not read `mcp.json` without it.
- 2026-12-09: Codex does not forward `GEMINI_API_KEY` to plugin servers. Document the verified `codex mcp add --env` override.
- 2026-12-09: The sponsor is Octran Technologies. The root README links light and dark logo variants to https://octran.tech.
- 2026-12-08: No tag or GitHub release until the user approves.

## Verified progress

- 2026-12-09: `pnpm lint`, `pnpm typecheck`, `pnpm test` pass: 133 tests, 1 live test skipped.
- 2026-12-09: `server/mcp-server.cjs` starts without `node_modules` and lists both MCP tools.
- 2026-12-09: Claude Code 2.1.328 installs the GitHub plugin and reports the MCP server connected.
- 2026-12-09: Codex CLI 0.170.0 installs in an isolated `CODEX_HOME`; `codex mcp list` shows the bundled server.
- 2026-12-08: Claude Code demos produced valid briefs and grounded plans.

## Blockers

- 2026-12-10: `video-to-code@0.1.0` is not published to npm yet. `npm whoami` has no login. The directory skill cannot run until the package is published.
- 2026-12-10: The directory may hold the pinned npm launcher for review, and it may still flag `video-to-plan` as close to the existing `video-to-code` names.
- 2026-12-09: Codex runtime demos remain unverified; the usage limit was the blocker.

## Next step

- 2026-12-10: Run tests, publish `video-to-code@0.1.0` to npm, push the branch and open the PR. Then submit `directory/` at claude.ai/directory/manage and validate again.
