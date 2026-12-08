import { GoogleGenAI } from '@google/genai';
import { EngineError } from '../errors.js';
import type { VideoAnalyzer } from './analyze.js';
import { createGeminiVideoAnalyzer, DEFAULT_GEMINI_MODEL } from './gemini.js';
import { mockAnalyzer } from './mock.js';

export type AnalyzerKind = 'gemini' | 'mock';

/** Gemini needs an API key. A missing key is reported when analysis runs, not at startup. */
export function createAnalyzer(kind: AnalyzerKind, env: NodeJS.ProcessEnv): VideoAnalyzer {
  if (kind === 'mock') return mockAnalyzer;
  const apiKey = env.GEMINI_API_KEY ?? env.GOOGLE_API_KEY;
  if (!apiKey) {
    return {
      name: 'gemini',
      fetchesYouTubeMetadata: false,
      analyze: async () => {
        throw new EngineError('missing_api_key', 'Set GEMINI_API_KEY in the environment that starts this process.');
      },
    };
  }
  const client = new GoogleGenAI({
    apiKey,
    // Bounded: 3 attempts for 408, 429 and 5xx responses, and a 10-minute ceiling per request.
    httpOptions: { timeout: 600_000, retryOptions: { attempts: 3, initialDelay: 1, maxDelay: 8 } },
  });
  return createGeminiVideoAnalyzer({
    client,
    model: env.VIDEO_TO_CODE_MODEL || DEFAULT_GEMINI_MODEL,
    // With a YouTube Data API key, YouTube links also send their title and description.
    youtube: env.YOUTUBE_API_KEY ? { apiKey: env.YOUTUBE_API_KEY } : undefined,
  });
}
