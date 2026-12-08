# Continuity

Keep under 80 lines. Dated entries only. No raw logs.

## Goal

- 2026-12-08: Package and release v0.1.0 for Claude Code and Codex. Both load one skill and one MCP server. Publish setup, a sample plan and a coverage table, and draft the release notes.

## Decisions

- 2026-12-08: `release/v0.1.0` is stacked on `feat/repo-planning` (PR #7, still open). Merge #7 first, then retarget the release PR to main.
- 2026-12-08: No tag or GitHub release until the user approves. The docs name v0.1.0 as a future tag.
- 2026-12-08: Codex bundles the server through `mcp.json` (portable, `type: stdio`, `cwd: ./`). Plugin key forwarding is unverified, so it is listed as a gap.
- 2026-12-08: The Claude manifest lists both Google hosts the server calls.
- 2026-12-08: The Gemini client uses `apiVersion: v1beta`, which the Interactions API needs for text and video. SDK errors keep their HTTP status.
- 2026-12-08: The plan checker lives in `tests/plan-check.ts` and counts adjacent evidence. The skill's template asks for repo-root paths.
- 2026-12-08: The demo clip is generated from `docs/examples/search-demo-filter.txt`, not committed. Sample plans are runs minus the chat text.

## Verified progress

- 2026-12-08: Clean clones built and tested (c524f76, 21d9e41, 8560c0c, 41fbc42). Lint, typecheck, build and 129 tests pass, with 1 live test skipped.
- 2026-12-08: Claude Code 2.1.328: installed from a clean clone. The local-file and YouTube demos each produced a brief, and both plans pass `tests/plan-check.ts`. The live smoke test passes.
- 2026-12-08: Codex CLI 0.170.0: installed from a clean clone, and the skill is visible to the model.

## Blockers

- 2026-12-08: Codex runtime demos are blocked. The ChatGPT account reached its Codex usage limit, reset Dec 10, 2026 1:38 PM.
- 2026-12-08: Codex key forwarding to plugin MCP servers is unverified.
- 2026-12-08: The plugin has no directory icon. The validator warns, which matters only for Anthropic's directory.

## Next step

- 2026-12-08: After #7 merges, retarget and merge the release PR. Then create the v0.1.0 tag and release with user approval. Run the Codex demos after the usage limit resets.
