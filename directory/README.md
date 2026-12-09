# Video to Plan

Video to Plan is the plugin-directory edition of [Video to Code](https://github.com/0xPolybit/video-to-code#readme). Give it a public YouTube link or a local MP4/WebM file and the idea you want to build. It returns concepts with timestamps and labels each claim as seen, stated or inferred. Pick one concept, and the skill maps it onto your repository: the entry points, the code that owns the behavior now, the helpers to reuse, the changes in order, the acceptance criteria, and the tests. It stops at the plan and edits nothing unless you ask.

The skill runs the published `video-to-code` command-line analyzer, pinned to the version in the skill. You need Node.js 22.12 or later. Local files also need FFmpeg with `ffmpeg` and `ffprobe` on PATH. Real analysis needs a Gemini API key in the environment that starts your coding client; the mock analyzer needs no key but returns fixed output.

The full plugin, which runs the analyzer as a local MCP server instead of the CLI, is in the same repository. It adds `analyze_video` and `inspect_segment` tools and a guided setup for Claude Code and Codex. This directory edition trades those tools for a package-only install that the plugin directory can review.

In Claude Code 2.1.275 or later, install this edition with `/plugin install video-to-plan --marketplace 0xPolybit/video-to-code`.

Video to Plan is sponsored by [Octran Technologies](https://octran.tech). The project is MIT licensed.
