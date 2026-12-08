import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { type AnalysisResult, AnalysisResultSchema } from '../src/analysis/schema.js';
import { readSkill } from '../src/skill/contract.js';

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/planning/${name}`, import.meta.url));
const REPO = fixture('repo');
const brief = JSON.parse(readFileSync(fixture('brief.json'), 'utf8')) as AnalysisResult;
const plan = readFileSync(fixture('plan.md'), 'utf8');

/** The plan's sections, in order. The skill's template uses the same headings. */
const SECTIONS = [
  'Inputs',
  'Video evidence',
  'Repo findings',
  'Reuse',
  'Changes',
  'Acceptance criteria',
  'Tests',
  'Open questions',
];
const INPUTS = ['Frames', 'Speech', 'Captions', 'Title', 'Description'];
/** A backticked `path` or `path:symbol`, with an optional (new) label after it. */
const REF = /`([\w./-]+\.(?:js|ts|tsx|json|md))(?::([\w.]+))?`( \(new\))?/g;
/** A timestamp: `[m:ss]` or `[m:ss–m:ss]`. */
const STAMP = /\[(\d+):(\d{2})(?:[–-](\d+):(\d{2}))?\]/g;

function section(markdown: string, name: string): string {
  return markdown.split(`## ${name}\n`)[1]?.split('\n## ')[0] ?? '';
}

/** Returns one problem per failed check. An empty list means every reference in the plan is grounded. */
function checkPlan(markdown: string, repo: string, result: AnalysisResult): string[] {
  const problems: string[] = [];
  const headings = [...markdown.matchAll(/^## (.+)$/gm)].map((match) => match[1]);
  if (headings.join('|') !== SECTIONS.join('|')) problems.push(`Sections are ${headings.join(', ')}.`);

  const inputs = section(markdown, 'Inputs');
  for (const name of INPUTS) if (!inputs.includes(name)) problems.push(`Inputs does not list ${name}.`);

  const ranges = [
    ...result.concepts.flatMap((concept) =>
      concept.evidence.flatMap((item) => (item.timeRange ? [item.timeRange] : [])),
    ),
    ...result.transcript.map((segment) => segment.timeRange),
    ...result.references.map((ref) =>
      ref.kind === 'clip' ? ref.timeRange : { startSeconds: ref.atSeconds, endSeconds: ref.atSeconds },
    ),
  ];
  for (const [stamp, minutes, seconds, endMinutes, endSeconds] of markdown.matchAll(STAMP)) {
    const start = Number(minutes) * 60 + Number(seconds);
    const end = endMinutes ? Number(endMinutes) * 60 + Number(endSeconds) : start;
    if (!ranges.some((range) => range.startSeconds <= start && end <= range.endSeconds)) {
      problems.push(`${stamp} is not in the brief's evidence.`);
    }
  }

  for (const [, file, symbol, isNew] of markdown.matchAll(REF)) {
    const full = path.join(repo, file);
    if (isNew) {
      if (existsSync(full)) problems.push(`${file} is marked (new) but exists.`);
    } else if (!existsSync(full)) {
      problems.push(`${file} does not exist.`);
    } else if (symbol) {
      const name = symbol.slice(symbol.lastIndexOf('.') + 1);
      const declared = new RegExp(`(function|class|const|let)\\s+${name}\\b|^\\s+${name}\\s*\\(`, 'm');
      if (!declared.test(readFileSync(full, 'utf8'))) problems.push(`${file} does not declare ${symbol}.`);
    }
  }

  if (![...section(markdown, 'Reuse').matchAll(REF)].some((match) => match[2])) {
    problems.push('Reuse cites no path:symbol.');
  }
  const numbers = [...section(markdown, 'Changes').matchAll(/^(\d+)\. /gm)].map((match) => Number(match[1]));
  if (numbers.length === 0 || numbers.some((number, index) => number !== index + 1)) {
    problems.push('Changes are not numbered 1, 2, 3.');
  }
  if (!/^- /m.test(section(markdown, 'Acceptance criteria'))) problems.push('No acceptance criteria.');
  if (!/\.test\.(js|ts)/.test(section(markdown, 'Tests'))) problems.push('Tests name no test file.');
  return problems;
}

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
