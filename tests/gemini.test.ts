import { ApiError } from '@google/genai';
import { describe, expect, it, vi } from 'vitest';
import { buildPrompt, createGeminiVideoAnalyzer, type GeminiClient } from '../src/analysis/gemini.js';
import { EngineError, type EngineErrorCode } from '../src/errors.js';
import type { MediaBundle } from '../src/media/prepare.js';
import type { VideoSource } from '../src/sources/index.js';

const youtube: VideoSource = {
  kind: 'youtube',
  videoId: 'aBcDeFgHiJk',
  url: 'https://www.youtube.com/watch?v=aBcDeFgHiJk',
};
const local: VideoSource = {
  kind: 'local',
  path: 'C:/clips/demo.webm',
  fileName: 'demo.webm',
  mimeType: 'video/webm',
};

const media: MediaBundle = {
  dir: 'C:/tmp/vtc-media',
  durationSeconds: 4,
  hasAudio: true,
  frames: [{ id: 'f1', atSeconds: 0, dense: false, data: 'AAAA' }],
  audio: 'C:/tmp/vtc-media/audio.wav',
  limitations: [],
};

const validOutput = JSON.stringify({
  summary: 'A search box that waits for typing to pause.',
  transcript: [],
  references: [{ id: 'c1', kind: 'clip', timeRange: { startSeconds: 12, endSeconds: 30 }, note: 'Results update.' }],
  concepts: [
    {
      name: 'Debounced search',
      summary: 'Delays the query until typing pauses.',
      confidence: 'high',
      evidence: [
        {
          sourceType: 'frames',
          label: 'visually_observed',
          timeRange: { startSeconds: 12, endSeconds: 30 },
          refs: ['c1'],
          note: 'Results update after a pause.',
        },
      ],
    },
  ],
  openQuestions: [],
  limitations: [],
});

interface FakeScript {
  fileStates?: string[];
  output?: string;
  status?: string;
  createError?: Error;
  deleteError?: Error;
}

/** A fake of the SDK surface the adapter uses. Records every call in order. */
function fakeClient(script: FakeScript = {}) {
  const calls: string[] = [];
  const states = [...(script.fileStates ?? ['ACTIVE'])];
  const client = {
    files: {
      upload: vi.fn(async () => {
        calls.push('upload');
        return { name: 'files/abc', uri: 'https://files.example/abc', state: 'PROCESSING' };
      }),
      get: vi.fn(async () => {
        calls.push('get');
        const state = states.length > 1 ? states.shift() : states[0];
        return { name: 'files/abc', uri: 'https://files.example/abc', state };
      }),
      delete: vi.fn(async () => {
        calls.push('delete');
        if (script.deleteError) throw script.deleteError;
        return {};
      }),
    },
    interactions: {
      create: vi.fn(async () => {
        calls.push('create');
        if (script.createError) throw script.createError;
        return { status: script.status ?? 'completed', output_text: script.output ?? validOutput, steps: [] };
      }),
    },
  };
  return { client: client as unknown as GeminiClient, calls, fake: client };
}

function analyzerWith(script: FakeScript, options: { maxPolls?: number } = {}) {
  const { client, calls, fake } = fakeClient(script);
  const sleep = vi.fn(async () => undefined);
  const analyzer = createGeminiVideoAnalyzer({
    client,
    model: 'test-model',
    pollIntervalMs: 1,
    maxPolls: options.maxPolls ?? 5,
    sleep,
  });
  return { analyzer, calls, fake, sleep };
}

async function failureCode(promise: Promise<unknown>): Promise<EngineErrorCode> {
  const error = await promise.catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(EngineError);
  return (error as EngineError).code;
}

describe('createGeminiVideoAnalyzer', () => {
  it('sends a YouTube link straight to interactions without uploading anything', async () => {
    const { analyzer, calls, fake } = analyzerWith({});

    const analysis = await analyzer.analyze({ source: youtube, goal: 'debounce' });

    expect(calls).toEqual(['create']);
    expect(fake.interactions.create).toHaveBeenCalledWith({
      model: 'test-model',
      input: [
        { type: 'video', uri: 'https://www.youtube.com/watch?v=aBcDeFgHiJk' },
        { type: 'text', text: buildPrompt('debounce') },
      ],
      store: false,
    });
    expect(analysis.concepts[0]?.name).toBe('Debounced search');
  });

  it('uploads the audio, waits for ACTIVE, analyzes the frames, then deletes the upload', async () => {
    const { analyzer, calls, fake } = analyzerWith({});

    await analyzer.analyze({ source: local, goal: null, media });

    expect(calls).toEqual(['upload', 'get', 'create', 'delete']);
    expect(fake.interactions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.arrayContaining([{ type: 'audio', uri: 'https://files.example/abc', mime_type: 'audio/wav' }]),
      }),
    );
  });

  it('sends frames without an upload when the file has no audio track', async () => {
    const { analyzer, calls, fake } = analyzerWith({});

    await analyzer.analyze({ source: local, goal: null, media: { ...media, audio: null, hasAudio: false } });

    expect(calls).toEqual(['create']);
    expect(fake.interactions.create).toHaveBeenCalledWith(
      expect.objectContaining({ input: expect.arrayContaining([expect.objectContaining({ type: 'image' })]) }),
    );
    expect(fake.interactions.create).not.toHaveBeenCalledWith(
      expect.objectContaining({ input: expect.arrayContaining([expect.objectContaining({ type: 'audio' })]) }),
    );
  });

  it('polls the upload until it is ACTIVE', async () => {
    const { analyzer, calls, sleep } = analyzerWith({ fileStates: ['PROCESSING', 'PROCESSING', 'ACTIVE'] });

    await analyzer.analyze({ source: local, goal: null, media });

    expect(calls).toEqual(['upload', 'get', 'get', 'get', 'create', 'delete']);
    expect(sleep).toHaveBeenCalledTimes(2);
  });

  it('reports a FAILED upload and still deletes it', async () => {
    const { analyzer, calls } = analyzerWith({ fileStates: ['PROCESSING', 'FAILED'] });

    expect(await failureCode(analyzer.analyze({ source: local, goal: null, media }))).toBe('processing_failed');
    expect(calls.at(-1)).toBe('delete');
  });

  it('gives up after maxPolls and still deletes the upload', async () => {
    const { analyzer, calls } = analyzerWith({ fileStates: ['PROCESSING'] }, { maxPolls: 3 });

    expect(await failureCode(analyzer.analyze({ source: local, goal: null, media }))).toBe('processing_timeout');
    expect(calls.filter((call) => call === 'get')).toHaveLength(3);
    expect(calls.at(-1)).toBe('delete');
  });

  it('keeps the analysis when deleting the upload fails', async () => {
    const { analyzer } = analyzerWith({ deleteError: new Error('network down') });

    const analysis = await analyzer.analyze({ source: local, goal: null, media });

    expect(analysis.concepts).toHaveLength(1);
  });

  it('reports an SDK failure with its HTTP status and no raw message', async () => {
    const { analyzer } = analyzerWith({
      createError: new ApiError({ message: 'secret detail', status: 500 }),
    });

    const error = await analyzer.analyze({ source: youtube, goal: null }).catch((caught: unknown) => caught);

    expect((error as EngineError).code).toBe('provider_error');
    expect((error as EngineError).message).toBe(
      'Gemini request failed (HTTP 500). Use a local .mp4 or .webm copy instead.',
    );
  });

  it('reports an interaction that did not complete', async () => {
    const { analyzer } = analyzerWith({ status: 'failed' });

    expect(await failureCode(analyzer.analyze({ source: youtube, goal: null }))).toBe('provider_error');
  });

  it('accepts JSON wrapped in a code fence', async () => {
    const { analyzer } = analyzerWith({ output: `\`\`\`json\n${validOutput}\n\`\`\`` });

    const analysis = await analyzer.analyze({ source: youtube, goal: null });

    expect(analysis.summary).toMatch(/search box/);
  });

  it('rejects output that is not JSON', async () => {
    const { analyzer } = analyzerWith({ output: 'Sure! Here is the analysis.' });

    expect(await failureCode(analyzer.analyze({ source: youtube, goal: null }))).toBe('invalid_output');
  });

  it('rejects JSON that breaks the schema, such as visual evidence without a timeRange', async () => {
    const broken = JSON.parse(validOutput);
    broken.concepts[0].evidence[0].timeRange = null;
    const { analyzer } = analyzerWith({ output: JSON.stringify(broken) });

    const error = await analyzer.analyze({ source: youtube, goal: null }).catch((caught: unknown) => caught);

    expect((error as EngineError).code).toBe('invalid_output');
    expect((error as EngineError).message).toContain('concepts.0.evidence.0');
  });
});

describe('YouTube title and description', () => {
  it('fetches them and quotes them in the prompt', async () => {
    const { client, fake } = fakeClient({});
    const youtubeFetch = vi.fn(
      async () =>
        new Response(
          JSON.stringify({ items: [{ snippet: { title: 'Debounce demo', description: 'Typing pauses.' } }] }),
          {
            status: 200,
          },
        ),
    );
    const analyzer = createGeminiVideoAnalyzer({
      client,
      model: 'test-model',
      youtube: { apiKey: 'k', fetch: youtubeFetch as unknown as typeof fetch },
    });

    await analyzer.analyze({ source: youtube, goal: null });

    expect(youtubeFetch).toHaveBeenCalledTimes(1);
    expect(fake.interactions.create).toHaveBeenCalledWith(
      expect.objectContaining({
        input: expect.arrayContaining([
          expect.objectContaining({ type: 'text', text: expect.stringContaining('"Debounce demo"') }),
        ]),
      }),
    );
  });

  it('stops before calling Gemini when the API reports no public video', async () => {
    const { client, fake } = fakeClient({});
    const youtubeFetch = vi.fn(async () => new Response(JSON.stringify({ items: [] }), { status: 200 }));
    const analyzer = createGeminiVideoAnalyzer({
      client,
      model: 'test-model',
      youtube: { apiKey: 'k', fetch: youtubeFetch as unknown as typeof fetch },
    });

    expect(await failureCode(analyzer.analyze({ source: youtube, goal: null }))).toBe('youtube_unavailable');
    expect(fake.interactions.create).not.toHaveBeenCalled();
  });

  it('reports that it fetches metadata only when a YouTube key is configured', () => {
    const { client } = fakeClient({});

    expect(createGeminiVideoAnalyzer({ client, model: 'm' }).fetchesYouTubeMetadata).toBe(false);
    expect(createGeminiVideoAnalyzer({ client, model: 'm', youtube: { apiKey: 'k' } }).fetchesYouTubeMetadata).toBe(
      true,
    );
  });

  it('offers a local copy when Gemini fails on a YouTube link', async () => {
    const { analyzer } = analyzerWith({ createError: new ApiError({ message: 'x', status: 500 }) });

    const error = await analyzer.analyze({ source: youtube, goal: null }).catch((caught: unknown) => caught);

    expect((error as EngineError).message).toContain('local .mp4 or .webm copy');
  });

  it('maps a 429 from Gemini to provider_limit', async () => {
    const { analyzer } = analyzerWith({ createError: new ApiError({ message: 'x', status: 429 }) });

    expect(await failureCode(analyzer.analyze({ source: youtube, goal: null }))).toBe('provider_limit');
  });
});

describe('buildPrompt', () => {
  it('names the goal when one is given and says so when none is', () => {
    expect(buildPrompt('debounce')).toContain('Focus on ideas related to this goal: debounce');
    expect(buildPrompt(null)).toContain('No goal was given');
  });

  it('says whether sampled frames come with audio', () => {
    expect(buildPrompt(null, media)).toContain('The audio track is attached');
    expect(buildPrompt(null, { ...media, audio: null, hasAudio: false })).toContain('no audio track');
  });
});
