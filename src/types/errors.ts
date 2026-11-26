export type SpotErrorCode =
  | 'PATH_NOT_FOUND'
  | 'PERMISSION_DENIED'
  | 'INVALID_PATH'
  | 'DATABASE_ERROR'
  | 'IO_ERROR'
  | 'SCAN_IN_PROGRESS'
  | 'SCAN_CANCELLED'
  | 'METADATA_READ_ERROR'
  | 'UNSUPPORTED_CODEC'
  | 'PLAYBACK_ERROR'
  | 'OUTPUT_DEVICE_ERROR'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'CONFLICT_ERROR'
  | 'OPERATION_INTERRUPTED'
  | 'INTERNAL_ERROR';

export interface SpotError {
  code: SpotErrorCode;
  what: string;
  why: string;
  nextStep: string;
  recoverable: boolean;
}

export function isSpotError(value: unknown): value is SpotError {
  if (typeof value !== 'object' || value === null) return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.code === 'string' &&
    typeof candidate.what === 'string' &&
    typeof candidate.why === 'string' &&
    typeof candidate.nextStep === 'string'
  );
}

export function toSpotError(err: unknown): SpotError {
  if (isSpotError(err)) return err;
  if (typeof err === 'string') {
    return {
      code: 'INTERNAL_ERROR',
      what: 'Spot encountered an unexpected error.',
      why: err,
      nextStep: 'Try again. If the issue persists, check Settings diagnostics.',
      recoverable: true,
    };
  }
  if (err instanceof Error) {
    return {
      code: 'INTERNAL_ERROR',
      what: 'Spot encountered an unexpected error.',
      why: err.message,
      nextStep: 'Try again. If the issue persists, restart Spot.',
      recoverable: true,
    };
  }
  return {
    code: 'INTERNAL_ERROR',
    what: 'Spot encountered an unknown error.',
    why: 'No additional details were provided.',
    nextStep: 'Try again or restart Spot.',
    recoverable: true,
  };
}
