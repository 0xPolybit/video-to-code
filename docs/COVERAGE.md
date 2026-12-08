# Coverage for v0.1.0

What was run for this release, and what it showed. A row says "Pass" only when that exact check ran. Anything else is marked as not run, blocked, or not available.

Environment, 2026-12-08: Windows 11 with Git Bash, Node 24.20.0, pnpm 11.19.0, FFmpeg 7.1.1, Claude Code 2.1.328, Codex CLI 0.170.0.

## Claude Code 2.1.328

| Check | Result | Notes |
| --- | --- | --- |
| Manifests validate (`claude plugin validate`) | Pass, one warning | Warning: no directory icon (`ICON_MISSING`). It matters only for Anthropic's plugin directory. |
| Install from a clean clone | Pass | Clone of `release/v0.1.0` at 41fbc42, then `pnpm install --frozen-lockfile` and `pnpm build`. Marketplace add, install and list all succeed. The plugin is read from the clone. |
| Skill and MCP server load from the plugin | Pass | `claude plugin details` lists one skill and one MCP server. The tool runs as `mcp__plugin_video-to-code_video-to-code__analyze_video`. |
| Server returns stable errors | Pass | With no key: `missing_api_key`, from the plugin's server (c524f76). |
| Environment key reaches the server | Pass | With a placeholder value, the server called Gemini and returned `provider_error`, not `missing_api_key`. |
| Local-file demo | Pass | A generated 12-second WebM, the fixture repo, commit 41fbc42. `analyze_video` returned a valid brief. The plan passes `tests/plan-check.ts`. Example: [plan-local-file.md](examples/plan-local-file.md). |
| Public YouTube demo | Pass | `https://www.youtube.com/watch?v=0hmQLOo5Z_0`, commit 41fbc42. Gemini analyzed the public link. The brief validates and the plan passes the checker. Title and description were not fetched (no key). Example: [plan-youtube.md](examples/plan-youtube.md). |
| Documented live smoke test (`tests/live`) | Pass | `VIDEO_TO_CODE_LIVE=1`, on the release branch at c6a73a8. It uses the same analyzer factory as the server. |
| `inspect_segment` through a client | Not run | Covered by MCP tests (an FFmpeg clip, in-memory client), not by a client demo. |
| Title and description via YouTube Data API | Not run | No `YOUTUBE_API_KEY` was available. |
| Install from GitHub with no local build | Not run | Expected to fail, because `dist/` is not committed. Documented as unsupported. |

## Codex CLI 0.170.0

| Check | Result | Notes |
| --- | --- | --- |
| Marketplace add and plugin add from a clean clone | Pass | Isolated `CODEX_HOME`. Installed `video-to-code@video-to-code` 0.1.0 from c524f76. |
| Skill visible to the model | Pass | `codex debug prompt-input` lists `video-to-code:video-to-code`. Checked on the release tree at c524f76. |
| MCP server from `mcp.json` starts | Not verified | No model session could start, so the server was never started from a session. |
| Local-file demo | Blocked | The ChatGPT account reached its Codex usage limit. The error gives a reset of Dec 10, 2026, 1:38 PM. |
| Public YouTube demo | Blocked | Same limit. |
| Gemini key reaches the plugin's server | Not verified | See the known gap in [SETUP.md](SETUP.md). |

## Other clients

| Client | Result |
| --- | --- |
| ChatGPT desktop app (Codex app) | Not available in this environment. Not tested. |
| Claude desktop app, claude.ai | Not available in this environment. Not tested. |

## Gemini

- Default model: `gemini-4-hydrogen`. Verified live by both demos and the smoke test.
- On 2026-12-08, the model returned HTTP 503 ("high demand") for several minutes during testing. Later runs succeeded.

## Checks on the release branch

| Check | Result |
| --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Pass. CI runs them on Node 22 and 24. |
| `pnpm test` | 130 passed, 1 skipped (the live test, which needs a key). |
| Fixture repo tests (`node --test` in `tests/fixtures/planning/repo`) | Pass, 2 tests. |
