# Continuity

Keep under 80 lines. Dated entries only. No raw logs.

## Goal

- 2026-12-10: Make the repo ready for public launch: demo GIF, one-line installs, CONTRIBUTING, issue templates, discussions, changelog and social preview. Work is on `launch/repo-readiness`.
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
- 2026-12-10: The README's demo GIF is a replay of `docs/examples/plan-youtube.md`, and the README says so. No live recording exists.
- 2026-12-10: The banner leaves the README header. `assets/readme-banner-wide.png` stays, and it is the source of `assets/social-preview.png`.
- 2026-12-10: No new tag yet. A new version must bump every manifest and the directory skill's `video-to-code@0.1.0` pin. The user chooses the version.
- 2026-12-10: No history rewrite. A pattern scan of all refs found no real key. The key-shaped matches are documentation placeholders.
- 2026-12-08: No tag or GitHub release until the user approves.

## Verified progress

- 2026-12-09: `pnpm lint`, `pnpm typecheck`, `pnpm test` pass: 133 tests, 1 live test skipped.
- 2026-12-09: `server/mcp-server.cjs` starts without `node_modules` and lists both MCP tools.
- 2026-12-09: Claude Code 2.1.328 installs the GitHub plugin and reports the MCP server connected.
- 2026-12-09: Codex CLI 0.170.0 installs in an isolated `CODEX_HOME`; `codex mcp list` shows the bundled server.
- 2026-12-08: Claude Code demos produced valid briefs and grounded plans.
- 2026-12-10: Pattern scan of all git history for Gemini, OpenAI and GitHub token shapes, and for committed env files: none.
- 2026-12-10: On `launch/repo-readiness`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (139 passed, 1 live skipped), `pnpm build` and the bundle check pass. The mock CLI smoke test runs.

## Blockers

- 2026-12-10: `video-to-code@0.1.0` is not published to npm yet. `npm whoami` has no login. The directory skill cannot run until the package is published.
- 2026-12-10: The directory may hold the pinned npm launcher for review, and it may still flag `video-to-plan` as close to the existing `video-to-code` names.
- 2026-12-09: Codex runtime demos remain unverified; the usage limit was the blocker.
- 2026-12-10: GitHub has no API for the social preview image. The user uploads `assets/social-preview.png` in Settings.
- 2026-12-10: Show HN needs the user's account, and it should follow a working install in both clients. Codex still needs the manual key override.

## Next step

- 2026-12-10: Run tests, push `launch/repo-readiness` and open the PR. After merge: upload the social preview, choose the next version for a tag, publish `video-to-code@0.1.0` to npm, then submit `directory/` at claude.ai/directory/manage.
