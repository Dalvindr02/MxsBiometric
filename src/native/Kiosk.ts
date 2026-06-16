import {NativeModules} from 'react-native';
import type {KioskNativeModule} from '../types/native';
import {TerminalAppError} from '../utils/errors';

const getModule = (): KioskNativeModule => {
  const nativeModule = NativeModules.KioskModule as KioskNativeModule | undefined;
  if (!nativeModule) {
    throw new TerminalAppError('NATIVE_MODULE_UNAVAILABLE', 'Kiosk module is unavailable.');
  }
  return nativeModule;
};

export const Kiosk = {
  enterKioskMode: () => getModule().enterKioskMode(),
  exitKioskMode: () => getModule().exitKioskMode(),
  hideSystemUi: () => getModule().hideSystemUi(),
  isInKioskMode: () => getModule().isInKioskMode(),
};
