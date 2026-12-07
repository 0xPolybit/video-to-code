export type EngineErrorCode =
  | 'invalid_source'
  | 'unsupported_format'
  | 'file_not_found'
  | 'file_too_large'
  | 'missing_api_key'
  | 'processing_failed'
  | 'processing_timeout'
  | 'provider_error'
  | 'invalid_output';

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
