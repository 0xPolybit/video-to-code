import { GoogleGenAI } from '@google/genai';
import { serveStdio } from '@modelcontextprotocol/server/stdio';
import type { VideoAnalyzer } from '../engine/analyze.js';
import { createGeminiVideoAnalyzer, DEFAULT_GEMINI_MODEL } from '../engine/gemini.js';
import { EngineError } from '../engine/errors.js';
import { createVideoToCodeServer } from './server.js';

// Built at connect time so a missing key shows up as a tool error, not a failed server start.
function buildAnalyzer(): VideoAnalyzer {
  const apiKey = process.env.GEMINI_API_KEY ?? process.env.GOOGLE_API_KEY;
  if (!apiKey) {
    return {
      analyze: async () => {
        throw new EngineError('missing_api_key', 'Set GEMINI_API_KEY in the environment that starts the MCP server.');
      },
    };
  }
  const client = new GoogleGenAI({
    apiKey,
    // Bounded: 3 attempts for 408, 429 and 5xx responses, and a 10-minute ceiling per request.
    httpOptions: { timeout: 600_000, retryOptions: { attempts: 3, initialDelay: 1, maxDelay: 8 } },
  });
  return createGeminiVideoAnalyzer({ client, model: process.env.VIDEO_TO_CODE_MODEL || DEFAULT_GEMINI_MODEL });
}

const handle = serveStdio(() => createVideoToCodeServer(buildAnalyzer()));
process.on('SIGINT', () => void handle.close());
