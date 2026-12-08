> Output of Claude Code 2.1.328 running video-to-code 0.1.0 from commit `41fbc42`, run on 2026-12-08.
> Input: https://www.youtube.com/watch?v=0hmQLOo5Z_0 (public, no YOUTUBE_API_KEY, so title and description were not fetched), analyzed with the fixture repo at tests/fixtures/planning/repo.
> The chat text around the plan is removed. The plan itself is unchanged.
> `tests/plan-check.ts` passes on it: sections, timestamps against the brief, paths, symbols and reuse.

# Plan: Wait for a 500 ms typing pause before querying

## Inputs
- Frames: sent_to_model
- Speech: sent_to_model (the video has no narration; all explanation is on-screen dialogue text)
- Captions: not_fetched
- Title: not_fetched
- Description: not_fetched

Without captions, title or description I can't check any uploader claims. The on-screen text covers the concept, so a local copy isn't needed.

## Video evidence
- [0:10–0:18] Per-keystroke search (stated, on_screen_text): a search box that lists results as you type sends the term to the server again on every keystroke.
- [0:21–0:49] Redundant queries (visually_observed, frames): typing "banana" sends 5 requests, one for each prefix.
- [1:08–1:29] Overload (visually_observed, frames): rapid taps reach Sent 121 and Queued 98, then the server goes OFFLINE.
- [1:37–1:41] Each keystroke restarts the timer (stated, on_screen_text): "Each input restarts the wait."
- [1:39–1:45] Query after the pause (stated, on_screen_text): "After 500 ms without another input, send the latest text."
- [1:54–1:58] Pause timer (visually_observed, frames): the "Time since last input" bar fills to 500 / 500 ms before Sent goes up.
- [1:58–2:12] One request (visually_observed, frames): one request is sent and one result ("banana") comes back.
- [2:28–2:35] Silent while typing (visually_observed, frames): during rapid taps, Sent stays at 0.
- [2:59–3:11] Collapse (stated, on_screen_text): 61 taps become one request.

## Repo findings
- `src/main.js:mountSearch`: on every `input` event it calls `box.onInput(event.target.value)`. It ignores the return value.
- `src/search/search-box.js:SearchBox`: `onInput(text)` calls `this.query(text)` straight away and returns the result. That's one query per keystroke. Its only callers are `src/main.js` and `tests/search-box.test.js`.
- `src/search/query.js:runQuery`: sends one fetch to `/api/search`. Its own comment says the caller decides how often to call it.

## Reuse
- `src/lib/debounce.js:debounce`: already clears and restarts the timer on every call, and runs `fn` once with the last arguments. That covers all the video's behaviour.
- `src/catalog/price-filter.js:PriceFilter`: already uses `debounce` in its constructor (250 ms). The search box should follow the same pattern.

## Changes
1. Edit `src/search/search-box.js`:
   - In the constructor, set `this.onInput = debounce((text) => this.query(text), waitMs)`. `waitMs` is a new constructor parameter that defaults to `500`.
   - Remove the `onInput` method.
   - Import `debounce` from `src/lib/debounce.js`.
   - Update the doc comments.
   - `onInput` will now return `undefined`. That's safe: the only production caller, `mountSearch`, ignores the return value.
2. No change to `src/main.js` or `src/search/query.js`.

## Acceptance criteria
- Typing "s", "sh", "shoe" quickly runs the query once, with "shoe", after the pause. [1:39–1:45], [1:58–2:12]
- No query runs while inputs keep arriving faster than the wait. [2:28–2:35]
- Pausing longer than the wait between two inputs runs two queries. (inferred)

## Tests
- `tests/search-box.test.js` (existing):
  - Update the current test. It expects a synchronous push, so it will fail after the change. Construct the box with a short wait (e.g. 20 ms) and await 40 ms before asserting `['shoe']`.
  - Add a burst case (`'s','sh','shoe'` gives `['shoe']`).
  - Add a two-pause case (two queries).
- `tests/debounce.test.js`: no change.

## Open questions
- Should an empty or whitespace-only query be skipped? The video doesn't show this.
- Should an in-flight request be aborted if the user starts typing again after it was sent? The video doesn't show this either.
- Is 500 ms right for this app? It's the video's number; `PriceFilter` uses 250 ms.
- The "61 taps" count [2:59–3:11] can't be checked, because the input field truncates the text. It doesn't affect the plan.
