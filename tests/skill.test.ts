import { describe, expect, it } from 'vitest';
import { ENGINE_ERROR_CODES } from '../src/errors.js';
import { ANALYZE_TOOL, INSPECT_TOOL } from '../src/skill/contract.js';
import { readSkill } from './skill-file.js';

describe('shared skill contract', () => {
  const skill = readSkill();

  it('has the frontmatter that Claude Code and Codex need', () => {
    expect(skill).toMatch(/^---\nname: video-to-code\ndescription: .+\n---\n/);
  });

  it('names the MCP tools the server registers', () => {
    expect(skill).toContain(`\`${ANALYZE_TOOL}\``);
    expect(skill).toContain(`\`${INSPECT_TOOL}\``);
  });

  it('documents every error code the engine can return', () => {
    for (const code of ENGINE_ERROR_CODES) {
      expect(skill).toContain(`\`${code}\``);
    }
  });
});
