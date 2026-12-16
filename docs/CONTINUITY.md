# Continuity

Keep under 80 lines. Dated entries only. No raw logs.

## Goal

- 2026-12-17: Prepare the v0.2.0 release: bump versions and the skill pin, rebuild the server bundle, update changelog/release notes/docs, merge contributor PRs, and hand off npm publish, directory submission and release tagging.
- 2026-12-10: Pass Anthropic's directory validation and submit the skill-only directory edition.

## Decisions

- 2026-12-17: Next version is 0.2.0. Bumped `package.json`, root `plugin.json`, `.claude-plugin/plugin.json`, `.codex-plugin/plugin.json`, `directory/.claude-plugin/plugin.json`, the MCP server version in `src/mcp/server.ts` (bundle rebuilt), and the directory skill's npx pin.
- 2026-12-17: Merged contributor PR #17 (PowerShell key setup, closes #14) and PR #16 (`ffmpeg_missing` test, closes #15) after both passed Node 22, Node 24 and GitGuardian CI.
- 2026-12-17: Docs no longer claim the directory listing or npm publish is live. README and SETUP say the repository includes Video to Plan prepared for the directory and runs the CLI from npm.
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
- 2026-12-10: No history rewrite. A pattern scan of all refs found no real key. The key-shaped matches are documentation placeholders.

## Verified progress

- 2026-12-17: On `release/v0.2.0`, `pnpm lint`, `pnpm typecheck`, `pnpm test` (140 passed, 1 live skipped), `pnpm build` and the bundle check pass; `npm pack` dry-run makes `video-to-code-0.2.0.tgz` (31.3 kB); `claude plugin validate --profile directory directory` passes.
- 2026-12-09: `server/mcp-server.cjs` starts without `node_modules` and lists both MCP tools.
- 2026-12-09: Claude Code 2.1.328 installs the GitHub plugin and reports the MCP server connected.
- 2026-12-09: Codex CLI 0.170.0 installs in an isolated `CODEX_HOME`; `codex mcp list` shows the bundled server.
- 2026-12-08: Claude Code demos produced valid briefs and grounded plans.
- 2026-12-10: Pattern scan of all git history for Gemini, OpenAI and GitHub token shapes, and for committed env files: none.

## Blockers

- 2026-12-17: `video-to-code@0.2.0` is not published to npm yet. `npm whoami` has no login. The directory skill cannot run until the package is published.
- 2026-12-17: Directory portal validation and submission are not run; they need the paid claude.ai account. The directory may hold the pinned npm launcher for review, and may still flag `video-to-plan` as close to the existing `video-to-code` names.
- 2026-12-17: Codex runtime demos remain unverified. The account is logged in as ChatGPT again, but no demo session has been run.
- 2026-12-17: GitHub has no API for the social preview image. The user uploads `assets/social-preview.png` in Settings.
- 2026-12-17: Show HN needs the user's account, and it should follow a working install in both clients.

## Next step

- 2026-12-17: Merge the `release/v0.2.0` PR. Then publish `video-to-code@0.2.0` to npm, tag and release v0.2.0, submit `directory/` at claude.ai/directory/manage, upload the social preview, and retry the Codex demos.
