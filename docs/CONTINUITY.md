# Continuity

Keep this file under 80 lines. Dated entries only. No raw logs.

## Current goal

YouTube links: the adapter normalizes standard, shortened and Shorts URLs. Gemini analyzes public links through its
YouTube URL input. With YOUTUBE_API_KEY, the title and description come from the YouTube Data API and go to the model
as the uploader's text. Every YouTube failure offers a local .mp4 or .webm copy.

## Decisions

- 2026-12-08: The adapter already handled the three URL forms. This change adds metadata, error codes and the local
  offer, not a new parser.
- 2026-12-08: Title and description come from one videos.list call (part=snippet, one quota unit) when
  YOUTUBE_API_KEY is set. Without the key, both are reported as not_fetched.
- 2026-12-08: The endpoint is youtube.googleapis.com/youtube/v3/videos, the host the videos.list reference uses.
- 2026-12-08: An ID missing from items fails with youtube_unavailable before Gemini is called. The docs say
  inaccessible IDs (private, deleted, or otherwise not public) are omitted from items.
- 2026-12-08: Quota errors map to provider_limit: reasons quotaExceeded and rateLimitExceeded (HTTP 403 in the docs),
  and HTTP 429. dailyLimitExceeded is not in the docs, so it is not mapped.
- 2026-12-08: Every YouTube failure message ends with the local-copy offer. The skill makes the same offer.

## Verified progress

- 2026-12-08: Docs check against the videos.list reference, the quota cost table and the error reference: part and id
  are required, the key goes in the query, one quota unit per call, default 10,000 units per day.
- 2026-12-08: Lint, typecheck and build pass. 101 tests pass, with the live test skipped. The YouTube tests use a
  fake fetch, and the Gemini tests use a fake client.
- 2026-12-08: The CLI with the mock prints the four input statuses. Gemini without a key exits 1 with
  missing_api_key. A non-YouTube link exits 1 with invalid_source.

## Blockers

- Not verified live: the title and description fields in a response, and the error JSON shape. The code assumes
  the standard Google shape (error.errors[].reason), which the reference does not state verbatim.
- Gemini accepts only public videos. An unlisted link passes the Data API lookup and may fail inside Gemini.
- No YOUTUBE_API_KEY or GEMINI_API_KEY in this environment.
- Plugin directory listing: no icon yet.

## Next step

With both keys set, run the one live smoke test (VIDEO_TO_CODE_LIVE=1 GEMINI_API_KEY=... pnpm test tests/live) and
one title fetch with YOUTUBE_API_KEY. Confirm the title and description fields and the error reason strings.
