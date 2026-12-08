/** Every code a caller can receive. The shared skill documents each one. */
export const ENGINE_ERROR_CODES = [
  'invalid_source',
  'unsupported_format',
  'file_not_found',
  'file_too_large',
  'missing_api_key',
  'processing_failed',
  'processing_timeout',
  'provider_error',
  'invalid_output',
  'unreadable_media',
  'ffmpeg_missing',
  'youtube_unavailable',
  'provider_limit',
  'unknown_analysis',
  'invalid_range',
  'media_too_long',
  'reinspection_unsupported',
] as const;

export type EngineErrorCode = (typeof ENGINE_ERROR_CODES)[number];

/** An expected failure with a stable code. The message is safe to show the developer. */
export class EngineError extends Error {
  constructor(
    readonly code: EngineErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'EngineError';
  }
}
