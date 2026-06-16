import {NativeModules} from 'react-native';
import type {FingerprintNativeModule} from '../types/native';
import type {FingerprintTemplate} from '../types/domain';
import {TerminalAppError} from '../utils/errors';

const moduleName = 'FingerprintModule';

const getModule = (): FingerprintNativeModule => {
  const nativeModule = NativeModules[moduleName] as FingerprintNativeModule | undefined;
  if (!nativeModule) {
    throw new TerminalAppError(
      'NATIVE_MODULE_UNAVAILABLE',
      'Fingerprint native module is not installed.',
      false,
    );
  }
  return nativeModule;
};

export const Fingerprint = {
  initialize: () => getModule().initialize(),
  enrollFingerprint: (employeeId: number, fingerType: string) =>
    getModule().enrollFingerprint(employeeId, fingerType),
  verifyFingerprint: (templates: FingerprintTemplate[]) =>
    getModule().verifyFingerprint(templates),
  deleteTemplate: (employeeId: number, fingerType: string) =>
    getModule().deleteTemplate(employeeId, fingerType),
  syncTemplates: (templates: FingerprintTemplate[]) => getModule().syncTemplates(templates),
};
