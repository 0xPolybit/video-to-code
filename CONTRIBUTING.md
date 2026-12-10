# Contributing to Video to Code

Thanks for helping. This guide covers local setup, the checks CI runs, and what a good change includes. The README covers what the project does.

## Set up

You need Node.js 22.12 or later, pnpm 11, and FFmpeg with `ffmpeg` and `ffprobe` on `PATH`.

```sh
pnpm install --frozen-lockfile
pnpm test
```

## Before you open a pull request

Run the same checks CI runs:

```sh
pnpm lint
pnpm typecheck
pnpm test
pnpm build
git diff --exit-code -- server/mcp-server.cjs   # prints nothing when the bundle is current
```

`pnpm build` regenerates `server/mcp-server.cjs`, the bundle that both plugins run. If you changed anything under `src/`, commit the regenerated bundle too. CI fails when it is stale.

## Rules for changes

- **Keep tests offline.** Mock provider calls to Gemini and YouTube. The one live smoke test runs only when you ask for it, with your own key:

  ```sh
  VIDEO_TO_CODE_LIVE=1 GEMINI_API_KEY=your-key pnpm test tests/live
  ```

- **Never commit keys, `.env` files or private media.** In docs and samples, use a placeholder such as `YOUR_API_KEY`.
- **Add a test for each new behaviour and each failure case you handle.** A bug fix needs a test that fails before the fix.
- **Update the docs your change touches**, such as the README, `docs/SETUP.md` and `CHANGELOG.md` under *Unreleased*.
- **Keep code files under 300 lines**, excluding generated files. [CLAUDE.md](CLAUDE.md) has the project's full conventions.

## Adding a video source

Add one adapter in `src/sources/` and register it in `src/sources/index.ts`. Mock its network calls in tests.

## Good first issues

Issues labeled [`good first issue`](https://github.com/0xPolybit/video-to-code/labels/good%20first%20issue) are small and scoped. Comment on one before you start, so two people do not work on the same change.

## Reporting problems

Use the bug report template. Include the error code if the tool returned one (for example `missing_api_key`), the client and its version, and your Node.js version. Remove API keys, private URLs and private media before you paste logs.

For questions and ideas, use [Discussions](https://github.com/0xPolybit/video-to-code/discussions).

## License

By contributing, you agree that your change is released under the [MIT License](LICENSE).
