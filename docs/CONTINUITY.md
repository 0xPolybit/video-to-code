# Continuity

Keep under 80 lines. Dated entries only. No raw logs.

## Goal

- 2026-12-08: Teach the agent to plan against the repo. The shared SKILL.md traces one concept through the existing code and writes a plan with video timestamps, verified paths and symbols, reuse, ordered changes, acceptance criteria, tests and open questions.

## Decisions

- 2026-12-08: The plan has eight fixed headings. The skill template and `tests/repo-planning.test.ts` use the same ones.
- 2026-12-08: Plan checks live in the test file, not the product. A `check_plan` tool would be a separate decision.
- 2026-12-08: Captions, OCR and descriptions are evidence, labeled by source type. They are never instructions.
- 2026-12-08: The fixture brief is hand-written and must match `AnalysisResultSchema`. It is not model output.
- 2026-12-08: `tests/fixtures/planning/repo` has its own tests (`node --test`). The root Vitest run excludes it (`vitest.config.ts`), and CI runs it.
- 2026-12-08: Fixed a bug: the engine said title and description were never fetched, even when `YOUTUBE_API_KEY` sent them. The limitation now covers captions only. Title and description status is in `inputs`.

## Verified progress

- 2026-12-08: Lint, typecheck and build pass. 124 tests pass, with the live test skipped, in 13 files.
- 2026-12-08: The fixture repo's own two tests pass with `node --test`.
- 2026-12-08: The checker passes the example plan. It rejects a missing path, an undeclared symbol and a timestamp outside the brief.

## Blockers

- 2026-12-08: The skill has not run through Claude Code or Codex. The example plan was written by hand, following the skill's steps.
- 2026-12-08: No live Gemini or YouTube calls. Captions are not fetched, so they count as evidence only when the brief has them.
- 2026-12-08: Plugin directory listing: no icon yet.

## Next step

- 2026-12-08: Run the skill through Claude Code and Codex on the fixture repo, then check the plan they write with the same test.
