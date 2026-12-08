# Continuity

Keep this file under 80 lines. Dated entries only. No raw logs.

## Current goal

Define the evidence format for analysis results. Zod schemas cover source metadata, inputs, transcript
segments, frame and clip references, concepts, evidence and open questions. Every evidence item has a
source type, a label, and a timeRange in seconds where the source is timed. Fixtures cover a silent UI
demo and a tutorial whose narration describes behavior no frame shows.

## Decisions

- 2026-12-08: Evidence has `sourceType` (frames, on_screen_text, speech, captions, title, description,
  inference) and `label` (visually_observed, stated, inferred). Each source type fixes its label, and
  the schema rejects a mismatch.
- 2026-12-08: Times are numbers of seconds. The model returns seconds too, so the engine does no MM:SS
  parsing.
- 2026-12-08: `coverage` is renamed `inputs`. Frames and speech are `sent_to_model`. Captions, title and
  description are `not_fetched`.
- 2026-12-08: Transcript segments and frame or clip references have IDs. Evidence `refs` must name existing
  IDs, and IDs must be unique.
- 2026-12-08: The model's output is the analysis body: summary, transcript, references, concepts,
  openQuestions, limitations. The engine adds analyzer, source, inputs and goal.
- 2026-12-08: Duration bounds are not enforced. `durationSeconds` is null until something measures it.
- 2026-12-08: The branch starts from main, which now includes the merged scaffold (PR #2).

## Verified progress

- 2026-12-08: Before the change, main passed lint, typecheck and 55 tests.
- 2026-12-08: After the change, lint, typecheck and build pass. 68 tests pass, with the live test skipped.
- 2026-12-08: New tests: fixtures validate, the silent demo has no transcript, the tutorial's narration
  claims are `stated`, and seven invalid cases are rejected (label mismatch, missing or extra timeRange,
  reversed range, negative time, dangling ref, duplicate ID). The CLI formats labels, seconds and open
  questions.
- 2026-12-08: The mock CLI smoke run exits 0 and prints the new label format. `claude plugin validate .`
  passes, with the two known warnings.

## Blockers

- Live Gemini calls: no `GEMINI_API_KEY` in this environment. The model ID `gemini-4-hydrogen`, the
  seconds-based timestamps and the prompt-only JSON are unverified against the live API.
- Plugin directory listing: no icon yet. CLAUDE.md at the plugin root triggers a validator warning.

## Next step

Run the live smoke test with a real key. Check that the model returns numeric timestamps, and that its
transcript and reference IDs resolve. Then decide whether to enforce duration bounds once a duration is
measured.
