> Output of Claude Code 2.1.328 running video-to-code 0.1.0 from commit `41fbc42`, run on 2026-12-08.
> Input: a generated 12-second WebM of a search box (see SETUP.md), analyzed with the fixture repo at tests/fixtures/planning/repo.
> The chat text around the plan is removed. The plan itself is unchanged.
> `tests/plan-check.ts` passes on it: sections, timestamps against the brief, paths, symbols and reuse.

# Plan: Delayed query execution after typing pause (debouncing)

## Inputs
- Frames: sent_to_model (sampled every 1 s across 12 s)
- Speech: unavailable (the file has no audio track)
- Captions: not_fetched
- Title: not_fetched
- Description: not_fetched

With no speech or captions, the plan only has what's on screen to go on. Nothing in the video gives the delay length, and anything that happens between the 1 s samples can't be seen.

## Video evidence
- [0:01–0:04] debounce (frames, visually_observed): the input reads "sh" at 1 s and "shoe" at 2 s. It still shows "shoe" with no search indicator at 3 s, and "Searching..." appears at 4 s.
- [0:02–0:04] debounce (inference, inferred): the search only starts after typing stops, so there is a delay between the last keystroke and the query.
- [0:00–0:04] stale results (on_screen_text, stated): "Old results: Boots and sandals" stays on screen while the user types and waits.
- [0:04–0:05] loading state (frames, visually_observed): "Searching..." shows inside the input at 4 s and is gone at 5 s, when the new results appear.

## Repo findings
- `src/main.js:mountSearch`: sends every `input` event to `box.onInput(event.target.value)` and ignores the return value.
- `src/search/search-box.js:SearchBox`: `onInput(text)` calls `this.query(text)` straight away on every keystroke and returns the result. Its only callers are `mountSearch` and `tests/search-box.test.js`.
- `src/search/query.js:runQuery`: sends one `/api/search` fetch per call. Its comment already says the caller decides how often to call it.

## Reuse
- `src/lib/debounce.js:debounce`: runs `fn` once, `waitMs` after the last call, with the last arguments. `tests/debounce.test.js` already tests this.
- `src/catalog/price-filter.js:PriceFilter`: already uses this pattern, assigning `debounce(..., 250)` to a handler in the constructor. Search should copy it.

## Changes
1. Edit `src/search/search-box.js`: import `debounce` from `src/lib/debounce.js`. In the constructor, set `this.onInput = debounce((text) => this.query(text), 250)` and remove the `onInput` method. Update the class comment. `onInput` will now return `undefined`. That's safe because `mountSearch` ignores the return value.
2. `src/main.js`: no change. `box.onInput(...)` still works as it is.

## Acceptance criteria
- Typing "s", "sh", "shoe" in a row runs exactly one query, with "shoe", after typing stops [0:01–0:04].
- No query runs until 250 ms after the last keystroke [0:02–0:04].

## Tests
- `tests/search-box.test.js` (existing): the current test checks the call synchronously, so it would fail after this change. Replace it with one that calls `onInput('s')`, `onInput('sh')`, `onInput('shoe')`, checks that `sent` is still empty right away, waits about 300 ms, then asserts `sent` equals `['shoe']`.

## Open questions
- **Delay length:** I used 250 ms to match `PriceFilter`. The video can't settle this because frames are 1 s apart [0:02–0:04].
- **Inline "Searching..." indicator** [0:04–0:05] and **keeping old results until new ones arrive** [0:00–0:05]: the video shows both, but neither is part of the debounce request. Do you want them in this change?
- **Stale responses:** if the user starts typing again while a request is still running, should the old response be cancelled or ignored? The plan doesn't handle this.
- **Empty input:** should clearing the box still send a query for `""`, or skip it?
