import React from 'react';
import { StatusBar } from 'react-native';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { RootNavigator } from '../navigation/RootNavigator';
import { persistor, store } from '../store/store';
import { useTerminalSyncScheduler } from '../features/sync/useTerminalSyncScheduler';
import { registerGlobalErrorHandler } from '../utils/errorHandler';
import { ensureCameraPermission } from '../utils/cameraPermission';
import { CrashBoundary } from './CrashBoundary';

const AppRuntime = () => {
  useTerminalSyncScheduler();

  React.useEffect(() => {
    ensureCameraPermission().catch(() => undefined);
  }, []);

  return <RootNavigator />;
};

export const AppRoot = () => {
  React.useEffect(() => {
    registerGlobalErrorHandler();
    ensureCameraPermission().catch(() => undefined);
  }, []);

  return (
    <Provider store={store}>
      <PersistGate loading={null} persistor={persistor}>
        <SafeAreaProvider>
          <StatusBar barStyle="light-content" backgroundColor="#0B1220" />
          <CrashBoundary>
            <AppRuntime />
          </CrashBoundary>
        </SafeAreaProvider>
      </PersistGate>
    </Provider>
  );
};
