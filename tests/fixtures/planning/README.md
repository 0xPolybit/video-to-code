# Planning fixture

A worked example for the planning steps in `skills/video-to-code/SKILL.md`.

- `brief.json`: an `AnalysisResult` for a YouTube video about a debounced search box. It is hand-written, not output from a model run. It must match the result schema.
- `repo/`: a small JavaScript project with an existing `debounce` helper. It has its own tests, run with `npm test` inside `repo/`. The root test suite excludes it.
- `plan.md`: the plan that follows the skill for `repo/` and `brief.json`. It was written by hand, following the skill's steps. No model produced it through the plugin.

`tests/repo-planning.test.ts` checks the plan against the brief and the repo.
