# Continuity

Keep this file under 80 lines. Dated entries only. No raw logs.

## Current goal

Scaffold the repo: TypeScript modules for source adapters, media analysis, the MCP server and the shared
skill; a CLI entry point; Vitest; Biome lint; GitHub Actions; and a README with the intended workflow.
A mock analyzer lets the CLI and CI run without API keys.

## Decisions

- 2026-12-08: Modules are `src/sources` (adapters), `src/analysis` (analyzer interface, Gemini, mock,
  schema), `src/mcp`, `src/cli` and `src/skill` (tool name and skill path). `src/engine` is removed.
- 2026-12-08: The result names its analyzer. Coverage reads `sent_to_model` only for Gemini. The mock
  reports `not_fetched`, because it sends nothing.
- 2026-12-08: Biome 2.6 handles lint and format. Markdown is excluded: Biome reformatted SKILL.md and
  moved its frontmatter.
- 2026-12-08: `.gitattributes` pins `eol=lf`. A Windows checkout with `core.autocrlf` produced CRLF files,
  which broke the frontmatter test and would fail Biome's format check.
- 2026-12-08: Node 22.12 or later. Vitest 5 does not support Node 20. CI runs Node 22 and 24.
- 2026-12-08: The CLI defaults to `--analyzer gemini`, so a missing key fails loudly. It does not fall
  back to the mock.
- 2026-12-08: CLI exit codes: 0 success, 1 analysis error, 2 usage error.

## Verified progress

- 2026-12-08: `pnpm lint`, `pnpm typecheck`, `pnpm test` (55 pass; 1 live test skipped) and `pnpm build`
  pass locally.
- 2026-12-08: Built CLI: `--analyzer mock` exits 0 offline. Gemini without a key exits 1 with
  `missing_api_key`. Bad usage exits 2.
- 2026-12-08: `.github/workflows/ci.yml` runs lint, typecheck, tests, build and the mock CLI smoke on
  Node 22 and 24. The first run on the PR is pending.

## Blockers

- Live Gemini calls: no `GEMINI_API_KEY` in this environment. The model ID `gemini-4-hydrogen` (from the
  docs examples) and prompt-based JSON are unverified against the live API.
- Plugin directory listing: no icon yet. CLAUDE.md at the plugin root triggers a validator warning.

## Next step

Confirm the CI run on the PR is green. Then run the live smoke test with a real key and confirm the
model ID and the JSON output.
