import type {
  BiometricMatch,
  CapturedPhoto,
  FaceTemplate,
  FingerprintTemplate,
} from './domain';

export type FingerprintEnrollmentResult = {
  employeeId: number;
  fingerType: string;
  templateData: string;
  templateVersion: string;
  quality: number;
};

export type FaceEnrollmentResult = {
  employeeId: number;
  templateData: string;
  templateVersion: string;
  quality: number;
};

export interface FingerprintNativeModule {
  initialize(): Promise<boolean>;
  enrollFingerprint(
    employeeId: number,
    fingerType: string,
  ): Promise<FingerprintEnrollmentResult>;
  verifyFingerprint(
    templates: FingerprintTemplate[],
  ): Promise<BiometricMatch | null>;
  deleteTemplate(employeeId: number, fingerType: string): Promise<boolean>;
  syncTemplates(templates: FingerprintTemplate[]): Promise<boolean>;
}

export interface FaceRecognitionNativeModule {
  initialize(): Promise<boolean>;
  captureFace(): Promise<CapturedPhoto>;
  cancelCapture(): Promise<boolean>;
  detectFace(photoPath: string): Promise<boolean>;
  generateEmbedding(photoPath: string): Promise<string>;
  verifyFace(
    embedding: string,
    templates: FaceTemplate[],
  ): Promise<BiometricMatch | null>;
  deleteTemplate(employeeId: number): Promise<boolean>;
  syncTemplates(templates: FaceTemplate[]): Promise<boolean>;
}

export interface KioskNativeModule {
  enterKioskMode(): Promise<boolean>;
  exitKioskMode(): Promise<boolean>;
  hideSystemUi(): Promise<boolean>;
  isInKioskMode(): Promise<boolean>;
}

export interface DeviceAdminNativeModule {
  isDeviceOwner(): Promise<boolean>;
  requestDeviceAdmin(): Promise<boolean>;
  setLockTaskPackages(packages: string[]): Promise<boolean>;
}
