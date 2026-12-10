# Changelog

All notable changes to Video to Code are listed here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow [Semantic Versioning](https://semver.org/).

## [Unreleased]

### Added

- Demo GIF at the top of the README, rendered from the saved sample run in `docs/examples/plan-youtube.md`.
- `CONTRIBUTING.md` with setup, the checks CI runs, and the rules for changes.
- Issue templates for bug reports and feature requests, and a link to GitHub Discussions.
- Social preview image at `assets/social-preview.png`.

### Changed

- Each client installs with one pasted line: `marketplace add` and `plugin install` are chained with `&&`.
- The README header links the sample plan and drops the banner. The banner file stays in `assets/`.

### Since 0.1.0

- The plugins install from GitHub without a build. `server/mcp-server.cjs` is committed, and CI fails if it is stale.
- A skill-only directory edition, `directory/` (Video to Plan), runs the published `video-to-code` CLI.
- The `video-to-code` CLI is packaged for npm. It is not published yet.

## [0.1.0] - 2026-12-08

First release.

### Added

- `analyze_video` MCP tool. It returns an `analysisId` and a brief of concepts, with evidence labeled `visually_observed`, `stated` or `inferred`.
- `inspect_segment` MCP tool. It re-samples up to 60 seconds of a local file. YouTube links return `reinspection_unsupported`.
- The shared `video-to-code` skill. It traces a concept through the repo and writes a plan that stops for review.
- A Claude Code plugin and a Codex plugin. Both run the same bundled server.
- Gemini analysis with `gemini-4-hydrogen` by default. Set `VIDEO_TO_CODE_MODEL` to use another model.

### Limits

- Local files up to 1 GB and 30 minutes.
- At most 20 analyses are kept in memory for `inspect_segment`.

### Known limitations

- Codex 0.170.0 does not forward `GEMINI_API_KEY` to plugin servers. The README documents the manual override.
- The Codex runtime demos were not verified in this release.

[Unreleased]: https://github.com/0xPolybit/video-to-code/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/0xPolybit/video-to-code/releases/tag/v0.1.0
