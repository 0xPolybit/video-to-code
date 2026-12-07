export type VideoSource =
  | { kind: 'youtube'; videoId: string; url: string }
  | { kind: 'local'; path: string; fileName: string; mimeType: 'video/mp4' | 'video/webm' };

/** Returns the source it recognizes, or null so the next adapter can try the input. */
export type SourceAdapter = (input: string, maxLocalBytes: number) => Promise<VideoSource | null>;
