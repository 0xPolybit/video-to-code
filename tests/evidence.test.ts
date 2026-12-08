import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { type AnalysisResult, AnalysisResultSchema } from '../src/analysis/schema.js';

const load = (name: string): AnalysisResult =>
  JSON.parse(readFileSync(new URL(`./fixtures/${name}`, import.meta.url), 'utf8')) as AnalysisResult;

const silent = load('silent-ui-demo.json');
const tutorial = load('tutorial-narration-gap.json');

describe('evidence format fixtures', () => {
  it('the silent UI demo matches the result schema', () => {
    expect(AnalysisResultSchema.safeParse(silent).success).toBe(true);
  });

  it('the tutorial matches the result schema', () => {
    expect(AnalysisResultSchema.safeParse(tutorial).success).toBe(true);
  });

  it('the silent demo has no narration, and its inference carries no timeRange', () => {
    expect(silent.transcript).toEqual([]);
    const inference = silent.concepts[1]?.evidence.find((item) => item.label === 'inferred');
    expect(inference?.timeRange).toBeNull();
  });

  it('the tutorial labels narration-only claims as stated, never visually observed', () => {
    const narrated = tutorial.concepts.filter((concept) =>
      concept.evidence.every((item) => item.sourceType === 'speech'),
    );

    expect(narrated).toHaveLength(2);
    for (const concept of narrated) {
      expect(concept.evidence.every((item) => item.label === 'stated')).toBe(true);
    }
  });

  it('the tutorial asks an open question about each narration claim that no frame shows', () => {
    const questions = tutorial.openQuestions.map((item) => item.question);

    expect(questions).toHaveLength(2);
    expect(questions.every((question) => question.includes('no frame shows'))).toBe(true);
  });
});

describe('evidence rules the schema enforces', () => {
  const mutations: [string, (draft: AnalysisResult) => void][] = [
    [
      'a label that contradicts its source type',
      (draft) => {
        draft.concepts[0].evidence[0].label = 'stated';
      },
    ],
    [
      'visual evidence without a timeRange',
      (draft) => {
        draft.concepts[0].evidence[0].timeRange = null;
      },
    ],
    [
      'title evidence with a timeRange',
      (draft) => {
        draft.concepts[1].evidence.push({
          sourceType: 'title',
          label: 'stated',
          timeRange: { startSeconds: 0, endSeconds: 1 },
          refs: [],
          note: 'The title says so.',
        });
      },
    ],
    [
      'a clip that ends before it starts',
      (draft) => {
        const clip = draft.references[1];
        if (clip?.kind === 'clip') clip.timeRange = { startSeconds: 12, endSeconds: 9 };
      },
    ],
    [
      'a negative frame time',
      (draft) => {
        const frame = draft.references[0];
        if (frame?.kind === 'frame') frame.atSeconds = -1;
      },
    ],
    [
      'an evidence ref that names no segment or reference',
      (draft) => {
        draft.concepts[0].evidence[0].refs = ['f9'];
      },
    ],
    [
      'a duplicate reference ID',
      (draft) => {
        draft.references[1].id = 'f1';
      },
    ],
  ];

  it.each(mutations)('rejects %s', (_label, change) => {
    const draft = structuredClone(silent);
    change(draft);

    expect(AnalysisResultSchema.safeParse(draft).success).toBe(false);
  });
});
