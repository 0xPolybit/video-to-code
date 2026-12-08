import { describe, expect, it } from 'vitest';
import { analyzeVideo } from '../../src/analysis/analyze.js';
import { createAnalyzer } from '../../src/analysis/select.js';

// Opt-in smoke test: calls the real Gemini API. Runs only when VIDEO_TO_CODE_LIVE=1 and a key is set.
const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
const live = process.env.VIDEO_TO_CODE_LIVE === '1' && Boolean(apiKey);

describe.skipIf(!live)('Gemini live smoke test', () => {
  it('analyzes the public YouTube example from the Gemini docs', async () => {
    // The same factory the MCP server and CLI use, so this checks the production client settings.
    const analyzer = createAnalyzer('gemini', process.env);

    const result = await analyzeVideo(analyzer, { video: 'https://www.youtube.com/watch?v=9hE5-98ZeCg' });

    expect(result.concepts.length).toBeGreaterThan(0);
    expect(result.inputs.frames).toBe('sent_to_model');
  }, 600_000);
});
