import { describe, expect, it, vi } from 'vitest';
import { createGeminiVideoAnalyzer, type GeminiClient } from '../src/analysis/gemini.js';
import { GEMINI_HTTP_OPTIONS } from '../src/analysis/select.js';
import { EngineError } from '../src/errors.js';

const youtube = { kind: 'youtube' as const, videoId: 'aBcDeFgHiJk', url: 'https://youtu.be/aBcDeFgHiJk' };

describe('Gemini client settings', () => {
  it('calls the v1beta API, which the Interactions API needs for text and video parts', () => {
    expect(GEMINI_HTTP_OPTIONS.apiVersion).toBe('v1beta');
  });

  it('keeps the HTTP status of an SDK error that is not an ApiError', async () => {
    const sdkError = Object.assign(new Error('the SDK message is not echoed'), { status: 400 });
    const client = { interactions: { create: vi.fn(async () => Promise.reject(sdkError)) } } as unknown as GeminiClient;
    const analyzer = createGeminiVideoAnalyzer({ client, model: 'test-model' });

    const error = await analyzer.analyze({ source: youtube, goal: null }).catch((caught: unknown) => caught);

    expect(error).toBeInstanceOf(EngineError);
    expect((error as EngineError).code).toBe('provider_error');
    expect((error as EngineError).message).toMatch(/^Gemini request failed \(HTTP 400\)\./);
    expect((error as EngineError).message).not.toContain('SDK message is not echoed');
  });
});
