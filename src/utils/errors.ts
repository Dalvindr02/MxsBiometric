import type {TerminalError, TerminalErrorCode} from '../types/domain';

export class TerminalAppError extends Error {
  code: TerminalErrorCode;
  recoverable: boolean;

  constructor(code: TerminalErrorCode, message: string, recoverable = true) {
    super(message);
    this.name = 'TerminalAppError';
    this.code = code;
    this.recoverable = recoverable;
  }

  toJSON(): TerminalError {
    return {
      code: this.code,
      message: this.message,
      recoverable: this.recoverable,
    };
  }
}

export const normalizeError = (error: unknown): TerminalError => {
  if (error instanceof TerminalAppError) {
    return error.toJSON();
  }

  if (error instanceof Error) {
    return {
      code: 'UNKNOWN',
      message: error.message,
      recoverable: true,
    };
  }

  return {
    code: 'UNKNOWN',
    message: 'Unexpected terminal error',
    recoverable: true,
  };
};
