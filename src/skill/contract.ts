import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The MCP tool the shared skill calls. The server registers it under this name. */
export const ANALYZE_TOOL = 'analyze_video';

/** The MCP tool that re-samples one range of an analyzed local file. */
export const INSPECT_TOOL = 'inspect_segment';

/** The one SKILL.md that Claude Code and Codex both load. */
export const SKILL_PATH = fileURLToPath(new URL('../../skills/video-to-code/SKILL.md', import.meta.url));

export function readSkill(): string {
  return readFileSync(SKILL_PATH, 'utf8');
}
