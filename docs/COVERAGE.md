# Coverage

What was run for the plugins and releases, and what it showed. A row says "Pass" only when that exact check ran. Anything else is marked as not run, blocked, or not available.

Environment, 2026-12-08: Windows 11 with Git Bash, Node 24.20.0, pnpm 11.19.0, FFmpeg 7.1.1, Claude Code 2.1.328, Codex CLI 0.170.0. Rechecked on 2026-12-09 on the same machine.

## Claude Code 2.1.328

| Check | Result | Notes |
| --- | --- | --- |
| Manifests validate (`claude plugin validate --profile directory`) | Pass | Exit 0, no findings. Plain `--strict` reports only that the development `CLAUDE.md` at the plugin root is not loaded as plugin context. |
| Install with no local build | Pass | `claude plugin marketplace add <repo path>` and `claude plugin install` against the working tree; `claude mcp list` reports the server as connected. The `0xPolybit/video-to-code` GitHub shorthand added the marketplace too. The plugin ships `server/mcp-server.cjs` and a directory icon. |
| Standalone server bundle | Pass | Copied `server/mcp-server.cjs` into a folder with no `node_modules`; it started and listed `analyze_video` and `inspect_segment`. Also covered by `tests/bundle.test.ts`. |
| Skill and MCP server load from the plugin | Pass | `claude plugin details` lists one skill and one MCP server. The tool runs as `mcp__plugin_video-to-code_video-to-code__analyze_video`. |
| Server returns stable errors | Pass | With no key: `missing_api_key`, from the plugin's server (c524f76). |
| Environment key reaches the server | Pass | With a placeholder value, the server called Gemini and returned `provider_error`, not `missing_api_key`. |
| Local-file demo | Pass | A generated 12-second WebM, the fixture repo, commit 41fbc42. `analyze_video` returned a valid brief. The plan passes `tests/plan-check.ts`. Example: [plan-local-file.md](examples/plan-local-file.md). |
| Public YouTube demo | Pass | `https://www.youtube.com/watch?v=0hmQLOo5Z_0`, commit 41fbc42. Gemini analyzed the public link. The brief validates and the plan passes the checker. Title and description were not fetched (no key). Example: [plan-youtube.md](examples/plan-youtube.md). |
| Documented live smoke test (`tests/live`) | Pass | `VIDEO_TO_CODE_LIVE=1`, on the release branch at c6a73a8. It uses the same analyzer factory as the server. |
| `inspect_segment` through a client | Not run | Covered by MCP tests (an FFmpeg clip, in-memory client), not by a client demo. |
| Title and description via YouTube Data API | Not run | No `YOUTUBE_API_KEY` was available. |

## Codex CLI 0.170.0

| Check | Result | Notes |
| --- | --- | --- |
| Marketplace add and plugin add from a clean clone | Pass | Isolated `CODEX_HOME`. Installed `video-to-code@video-to-code` 0.1.0 from c524f76. |
| Install the bundled plugin | Pass | Isolated `CODEX_HOME` on 2026-12-09. `codex plugin add` copied `server/mcp-server.cjs`, and `codex mcp list` shows the plugin's `video-to-code` server with the bundle as its command. |
| Skill visible to the model | Pass | `codex debug prompt-input` lists `video-to-code:video-to-code`. Checked on the release tree at c524f76. |
| MCP server starts inside a session | Not verified | `codex mcp list` shows the server config, but no model session could start to launch it. |
| Local-file demo | Not run | The ChatGPT account hit its Codex usage limit on 2026-12-10. The account is logged in again as of 2026-12-17; the demo has not been retried. |
| Public YouTube demo | Not run | Same usage-limit block; not retried yet. |
| Gemini key reaches the plugin's server | Not verified | See the known gap in [SETUP.md](SETUP.md). |

## Other clients

| Client | Result |
| --- | --- |
| ChatGPT desktop app (Codex app) | Not available in this environment. Not tested. |
| Claude desktop app, claude.ai | Not available in this environment. Not tested. |

## Directory submission package (2026-12-10)

| Check | Result | Notes |
| --- | --- | --- |
| `claude plugin validate directory` | Pass | No warnings. The plugin provides one skill and no MCP server. |
| `claude plugin validate --profile directory directory` | Pass | Exit 0. |
| Install from the repository marketplace | Pass | Installed `video-to-plan@video-to-code` in an isolated config; `claude plugin list` shows it and `claude mcp list` shows no MCP servers. |
| npm package install | Pass | `npm pack` produced a 31 KB tarball; a global install of that tarball ran `video-to-code analyze ... --analyzer mock --json`. The package is not published yet. |
| Portal validation | Not run | Needs the paid claude.ai account. The previous portal run blocked the repository root on its local MCP server, scripts, lockfiles and the name. The new submission is the skill-only `directory/` folder, named `video-to-plan`. |

## Gemini

- Default model: `gemini-4-hydrogen`. Verified live by both demos and the smoke test.
- On 2026-12-08, the model returned HTTP 503 ("high demand") for several minutes during testing. Later runs succeeded.

## Checks on main (2026-12-17)

| Check | Result |
| --- | --- |
| `pnpm lint`, `pnpm typecheck`, `pnpm build` | Pass. CI runs them on Node 22 and 24. |
| `pnpm test` | 140 passed, 1 skipped (the live test, which needs a key). |
| Fixture repo tests (`node --test` in `tests/fixtures/planning/repo`) | Pass, 2 tests. |
