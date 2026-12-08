# Plan: Debounced search

## Inputs
- Frames: sent_to_model (analyzed)
- Speech: sent_to_model (analyzed)
- Captions: not_fetched (the engine does not fetch caption tracks)
- Title: sent_to_model (analyzed)
- Description: sent_to_model (analyzed)

## Video evidence
- [0:12–0:30] visually_observed (frames): the result list changes only after typing pauses.
- [0:14–0:16] stated (on-screen text): a Searching label shows while the old results stay on screen.
- [0:05–0:09] stated (speech): the narrator says the results load once typing stops.
- untimed stated (description): the uploader calls it live search with a debounce.
- inferred: the video does not show the pause length, so the delay is unknown.

## Repo findings
- `src/main.js:mountSearch`: sends every `input` event to `box.onInput` as it happens, with no delay.
- `src/search/search-box.js:SearchBox.onInput`: calls `this.query(text)` at once and returns the result.
- `src/search/query.js:runQuery`: sends one request to `/api/search` per call. Its callers decide how often that happens.
- `src/catalog/price-filter.js:PriceFilter`: already wraps its query in `debounce` for the price slider.
- Callers of `SearchBox.onInput`: `mountSearch` ignores the return value. The only other caller is the test file.
- Existing tests: `tests/search-box.test.js` expects the query to run at once. `tests/debounce.test.js` covers the timing rule.

## Reuse
- `src/lib/debounce.js:debounce`: runs a function once, after calls stop for `waitMs`. Wrap `runQuery` with it instead of writing a timer. `PriceFilter` already uses it, so the pattern is established.

## Changes
1. Edit `src/search/search-box.js`: import `debounce` from `src/lib/debounce.js`, and in the constructor store `this.runDebounced = debounce(query, waitMs)`, with `waitMs` defaulting to 300.
2. Edit `src/search/search-box.js` (`SearchBox.onInput`): call `this.runDebounced(text)` in place of `this.query(text)`. The method stops returning the result. No caller in this repo uses it (see Repo findings), and Open questions asks about callers outside the repo.

## Acceptance criteria
- Typing `s`, `sh` and `shoe` within 300 ms sends one query, for `shoe`, after the pause. Matches [0:12–0:30].
- A single keystroke sends its query after the same 300 ms pause. Matches [0:12–0:30].

## Tests
- `tests/search-box.test.js` (existing): change `onInput passes the text to the query` to wait past the pause before it checks the call.
- `tests/search-box.test.js` (existing): add `a burst of input runs one query after the pause`, which covers the first acceptance criterion.
- No new test file. `tests/debounce.test.js` already covers the timing rule.

## Open questions
- The video shows a Searching label at [0:14–0:16], but the repo has no loading state. Should the plan add one? It is not in the changes above.
- The video does not show the pause length, so 300 ms is a guess. A local copy of the video would let `inspect_segment` check the timing. YouTube links cannot be re-sampled.
- Does anything outside this repo use the return value of `SearchBox.onInput`? The changes above stop returning it.
