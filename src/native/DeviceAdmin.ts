import {NativeModules} from 'react-native';
import type {DeviceAdminNativeModule} from '../types/native';
import {TerminalAppError} from '../utils/errors';

const getModule = (): DeviceAdminNativeModule => {
  const nativeModule = NativeModules.DeviceAdminModule as DeviceAdminNativeModule | undefined;
  if (!nativeModule) {
    throw new TerminalAppError(
      'NATIVE_MODULE_UNAVAILABLE',
      'Device admin module is unavailable.',
    );
  }
  return nativeModule;
};

export const DeviceAdmin = {
  isDeviceOwner: () => getModule().isDeviceOwner(),
  requestDeviceAdmin: () => getModule().requestDeviceAdmin(),
  setLockTaskPackages: (packages: string[]) => getModule().setLockTaskPackages(packages),
};
