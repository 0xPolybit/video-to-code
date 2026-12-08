import type { VideoAnalyzer } from './analyze.js';

/** Offline stand-in for the model. Fixed output, labeled as not read from any media. */
export const mockAnalyzer: VideoAnalyzer = {
  name: 'mock',
  fetchesYouTubeMetadata: false,
  async analyze() {
    return {
      summary: 'Mock analysis: fixed example output. No video was read.',
      transcript: [],
      references: [],
      concepts: [
        {
          name: 'Example concept',
          summary: 'Placeholder concept from the mock analyzer.',
          confidence: 'low',
          evidence: [
            {
              sourceType: 'inference',
              label: 'inferred',
              timeRange: null,
              refs: [],
              note: 'Produced by the mock analyzer, not by a model.',
            },
          ],
        },
      ],
      openQuestions: [],
      limitations: ['Mock analyzer: no frames, audio or speech were analyzed.'],
    };
  },
};
