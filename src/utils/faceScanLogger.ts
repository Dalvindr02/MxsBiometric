const TAG = '[FaceScan]';

type FaceScanLogPayload = Record<string, unknown>;

export const faceScanLogger = {
  info(message: string, payload?: FaceScanLogPayload) {
    if (payload) {
      console.log(TAG, message, payload);
    } else {
      console.log(TAG, message);
    }
  },
  success(message: string, payload?: FaceScanLogPayload) {
    if (payload) {
      console.log(TAG, 'SUCCESS:', message, payload);
    } else {
      console.log(TAG, 'SUCCESS:', message);
    }
  },
  fail(message: string, payload?: FaceScanLogPayload) {
    if (payload) {
      console.warn(TAG, 'FAILED:', message, payload);
    } else {
      console.warn(TAG, 'FAILED:', message);
    }
  },
  warn(message: string, payload?: FaceScanLogPayload) {
    if (payload) {
      console.warn(TAG, 'WARN:', message, payload);
    } else {
      console.warn(TAG, 'WARN:', message);
    }
  },
  error(message: string, error: unknown, payload?: FaceScanLogPayload) {
    console.error(TAG, 'ERROR:', message, {
      ...(payload ?? {}),
      error: error instanceof Error ? error.message : String(error),
    });
  },
};
