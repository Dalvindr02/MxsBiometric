import { Alert } from 'react-native';

const getGlobalErrorUtils = () => (globalThis as any).ErrorUtils;

export const registerGlobalErrorHandler = () => {
  const ErrorUtils = getGlobalErrorUtils();
  const defaultHandler = ErrorUtils?.getGlobalHandler?.();

  const handleError = (error: any, isFatal = false) => {
    const message = error instanceof Error ? error.message : String(error);
    const title = isFatal ? 'Fatal application error' : 'Application error';

    setTimeout(() => {
      Alert.alert(title, message, [{ text: 'OK' }], { cancelable: true });
    }, 0);

    if (typeof defaultHandler === 'function') {
      defaultHandler(error, isFatal);
    }
  };

  if (ErrorUtils?.setGlobalHandler) {
    ErrorUtils.setGlobalHandler(handleError);
  }

  if (typeof (globalThis as any).onunhandledrejection === 'undefined') {
    (globalThis as any).onunhandledrejection = (event: any) => {
      handleError(event?.reason ?? 'Unhandled promise rejection', false);
    };
  }

  if (typeof (globalThis as any).onerror === 'undefined') {
    (globalThis as any).onerror = (
      message: any,
      source?: any,
      lineno?: any,
      colno?: any,
      error?: any,
    ) => {
      handleError(error ?? message, true);
      return false;
    };
  }
};
