import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { type AnalysisResult, AnalysisResultSchema } from '../src/analysis/schema.js';
import { readSkill } from '../src/skill/contract.js';
import { checkPlan, SECTIONS, section } from './plan-check.js';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/planning/${name}`, import.meta.url));
const REPO = fixture('repo');
const brief = JSON.parse(readFileSync(fixture('brief.json'), 'utf8')) as AnalysisResult;
const plan = readFileSync(fixture('plan.md'), 'utf8');

describe('repo planning fixture', () => {
  it('the brief matches the result schema', () => {
    expect(AnalysisResultSchema.safeParse(brief).success).toBe(true);
  });

  it('the example plan is about the concept the brief names', () => {
    expect(plan.split('\n')[0]).toBe('# Plan: Debounced search');
    expect(brief.concepts.map((concept) => concept.name)).toContain('Debounced search');
  });

  it('the example plan passes every grounding check', () => {
    expect(checkPlan(plan, REPO, brief)).toEqual([]);
  });

  it('accepts a span that two pieces of evidence cover together, and rejects it when one covers it alone', () => {
    // The fixture has evidence for 12–30 s. Adding 30–34 s makes 12–34 s covered only jointly.
    const cited = plan.replace('## Acceptance criteria\n', '## Acceptance criteria\n- Typing spans [0:12–0:34].\n');
    const extended = {
      ...brief,
      references: [
        ...brief.references,
        { id: 'c9', kind: 'clip' as const, timeRange: { startSeconds: 30, endSeconds: 34 }, note: 'Continues.' },
      ],
    };

    expect(checkPlan(cited, REPO, extended)).toEqual([]);
    expect(checkPlan(cited, REPO, brief)).toEqual(["[0:12–0:34] is not in the brief's evidence."]);
  });

  it('the example plan reuses the existing debounce helper and creates no new file', () => {
    expect(section(plan, 'Reuse')).toContain('`src/lib/debounce.js:debounce`');
    expect(plan).not.toContain('(new)');
  });

  it('the checker rejects a reused path the repo does not have', () => {
    const bad = plan.replace('- `src/lib/debounce.js:debounce`', '- `src/lib/debounce-utils.js:debounce`');

    expect(bad).not.toBe(plan);
    expect(checkPlan(bad, REPO, brief)).toEqual(['src/lib/debounce-utils.js does not exist.']);
  });

  it('the checker rejects a symbol the file does not declare', () => {
    const bad = plan.replace(
      '- `src/search/search-box.js:SearchBox.onInput`',
      '- `src/search/search-box.js:SearchBox.onKeyDown`',
    );

    expect(bad).not.toBe(plan);
    expect(checkPlan(bad, REPO, brief)).toEqual(['src/search/search-box.js does not declare SearchBox.onKeyDown.']);
  });

  it('the checker rejects a timestamp the brief does not contain', () => {
    const bad = plan.replace('[0:14–0:16] stated (on-screen text)', '[0:40–0:50] stated (on-screen text)');

    expect(bad).not.toBe(plan);
    expect(checkPlan(bad, REPO, brief)).toEqual(["[0:40–0:50] is not in the brief's evidence."]);
  });

  it('the skill template uses the headings the checker expects', () => {
    const skill = readSkill();

    for (const heading of SECTIONS) expect(skill).toContain(`## ${heading}\n`);
  });
});
