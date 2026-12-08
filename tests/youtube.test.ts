import { describe, expect, it, vi } from 'vitest';
import { EngineError } from '../src/errors.js';
import { fetchYouTubeMetadata, parseYouTubeVideoId } from '../src/sources/youtube.js';

const ID = 'aBcDeFgHiJk';
const KEY = 'secret-key';

/** A fake of the one fetch the adapter makes. It records the URL it was asked for. */
function fakeFetch(status: number, body: unknown) {
  return vi.fn(async (_url: URL) => new Response(JSON.stringify(body), { status }));
}

describe('YouTube links', () => {
  it.each([
    'https://www.youtube.com/watch?v=aBcDeFgHiJk&list=PL1',
    'https://YOUTUBE.COM/watch?v=aBcDeFgHiJk',
    'https://youtu.be/aBcDeFgHiJk?si=abc&t=10',
    'https://www.youtube.com/shorts/aBcDeFgHiJk?feature=share',
    'https://m.youtube.com/shorts/aBcDeFgHiJk',
  ])('normalizes %s to the video ID', (link) => {
    expect(parseYouTubeVideoId(link)).toBe(ID);
  });

  it('rejects a channel page', () => {
    expect(parseYouTubeVideoId('https://www.youtube.com/@somechannel')).toBeNull();
  });
});

describe('fetchYouTubeMetadata', () => {
  it('reads the title and description with one videos.list call', async () => {
    const fetchMock = fakeFetch(200, {
      items: [{ snippet: { title: 'Debounce demo', description: 'Typing pauses.' } }],
    });

    const metadata = await fetchYouTubeMetadata(ID, KEY, fetchMock as unknown as typeof fetch);

    expect(metadata).toEqual({ title: 'Debounce demo', description: 'Typing pauses.' });
    const requested = fetchMock.mock.calls[0]?.[0];
    expect(requested?.host).toBe('youtube.googleapis.com');
    expect(requested?.pathname).toBe('/youtube/v3/videos');
    expect(requested?.searchParams.get('part')).toBe('snippet');
    expect(requested?.searchParams.get('id')).toBe(ID);
  });

  it('reports youtube_unavailable when the API returns no item, and offers a local copy', async () => {
    const error = await fetchYouTubeMetadata(ID, KEY, fakeFetch(200, { items: [] }) as unknown as typeof fetch).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(EngineError);
    expect((error as EngineError).code).toBe('youtube_unavailable');
    expect((error as EngineError).message).toContain('local .mp4 or .webm copy');
  });

  it('reports provider_limit for a quota error, and never echoes the key', async () => {
    const body = { error: { errors: [{ reason: 'quotaExceeded' }] } };

    const error = await fetchYouTubeMetadata(ID, KEY, fakeFetch(403, body) as unknown as typeof fetch).catch(
      (caught: unknown) => caught,
    );

    expect((error as EngineError).code).toBe('provider_limit');
    expect((error as EngineError).message).not.toContain(KEY);
  });

  it('reports provider_error for other HTTP failures', async () => {
    const error = await fetchYouTubeMetadata(ID, KEY, fakeFetch(500, {}) as unknown as typeof fetch).catch(
      (caught: unknown) => caught,
    );

    expect((error as EngineError).code).toBe('provider_error');
  });

  it('reports provider_error when the request cannot be sent', async () => {
    const failing = vi.fn(async () => {
      throw new TypeError('network down');
    });

    const error = await fetchYouTubeMetadata(ID, KEY, failing as unknown as typeof fetch).catch(
      (caught: unknown) => caught,
    );

    expect((error as EngineError).code).toBe('provider_error');
  });
});
