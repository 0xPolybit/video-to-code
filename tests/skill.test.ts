import { describe, expect, it } from 'vitest';
import { ENGINE_ERROR_CODES } from '../src/errors.js';
import { ANALYZE_TOOL, readSkill } from '../src/skill/contract.js';

describe('shared skill contract', () => {
  const skill = readSkill();

  it('has the frontmatter that Claude Code and Codex need', () => {
    expect(skill).toMatch(/^---\nname: video-to-code\ndescription: .+\n---\n/);
  });

  it('calls the MCP tool that the server registers', () => {
    expect(skill).toContain(`\`${ANALYZE_TOOL}\``);
  });

  it('documents every error code the engine can return', () => {
    for (const code of ENGINE_ERROR_CODES) {
      expect(skill).toContain(`\`${code}\``);
    }
  });
});
