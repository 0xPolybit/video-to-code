import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { AnalysisResult } from '../src/analysis/schema.js';

/** The plan's sections, in order. The skill's template uses the same headings. */
export const SECTIONS = [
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

export function section(markdown: string, name: string): string {
  return markdown.split(`## ${name}\n`)[1]?.split('\n## ')[0] ?? '';
}

/** Returns one problem per failed check. An empty list means every reference in the plan is grounded. */
export function checkPlan(markdown: string, repo: string, result: AnalysisResult): string[] {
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
  // Touching or overlapping evidence counts together, so a span that two items cover is grounded.
  const covered: [number, number][] = [];
  for (const { startSeconds, endSeconds } of [...ranges].sort((a, b) => a.startSeconds - b.startSeconds)) {
    const last = covered.at(-1);
    if (last && startSeconds <= last[1]) last[1] = Math.max(last[1], endSeconds);
    else covered.push([startSeconds, endSeconds]);
  }
  for (const [stamp, minutes, seconds, endMinutes, endSeconds] of markdown.matchAll(STAMP)) {
    const start = Number(minutes) * 60 + Number(seconds);
    const end = endMinutes ? Number(endMinutes) * 60 + Number(endSeconds) : start;
    if (!covered.some(([from, to]) => from <= start && end <= to)) {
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
