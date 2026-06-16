import { NativeModules } from 'react-native';
import type { FaceRecognitionNativeModule } from '../types/native';
import type { FaceTemplate } from '../types/domain';
import { TerminalAppError } from '../utils/errors';

const moduleName = 'FaceRecognitionModule';

const getModule = (): FaceRecognitionNativeModule => {
  const nativeModule = NativeModules[moduleName] as
    | FaceRecognitionNativeModule
    | undefined;
  if (!nativeModule) {
    throw new TerminalAppError(
      'NATIVE_MODULE_UNAVAILABLE',
      'Face recognition native module is not installed.',
      false,
    );
  }
  return nativeModule;
};

export const FaceRecognition = {
  initialize: () => getModule().initialize(),
  captureFace: () => getModule().captureFace(),
  cancelCapture: () => getModule().cancelCapture(),
  detectFace: (photoPath: string) => getModule().detectFace(photoPath),
  generateEmbedding: (photoPath: string) =>
    getModule().generateEmbedding(photoPath),
  verifyFace: (embedding: string, templates: FaceTemplate[]) =>
    getModule().verifyFace(embedding, templates),
  deleteTemplate: (employeeId: number) =>
    getModule().deleteTemplate(employeeId),
  syncTemplates: (templates: FaceTemplate[]) =>
    getModule().syncTemplates(templates),
};
