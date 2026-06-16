export type TerminalMode = 'DEVICE' | 'ENROLLMENT';
export type AttendanceType = 'CHECK_IN' | 'CHECK_OUT';
export type VerificationType = 'FACE' | 'FINGERPRINT';
export type SyncStatus =
  | 'PENDING'
  | 'UPLOADING_PHOTO'
  | 'SUBMITTING'
  | 'SYNCED'
  | 'FAILED';

export type TerminalErrorCode =
  | 'OFFLINE'
  | 'SYNC_FAILURE'
  | 'TEMPLATE_CORRUPTION'
  | 'SCANNER_DISCONNECTED'
  | 'CAMERA_FAILURE'
  | 'AUTHENTICATION_FAILURE'
  | 'STORAGE_FAILURE'
  | 'NATIVE_MODULE_UNAVAILABLE'
  | 'UNKNOWN';

export type DeviceCredentials = {
  deviceId: number;
  deviceToken: string;
  apiKey: string;
};

export type DeviceRegistrationRequest = {
  deviceCode: string;
  apiKey: string;
};

export type DeviceRegistrationResponse = DeviceCredentials & {
  deviceCode: string;
  registeredAt: string;
};

export type Employee = {
  employeeId: number;
  employeeCode: string;
  name: string;
  department?: string | null;
  designation?: string | null;
  active: boolean;
  lastUpdated: string;
};

export type FaceTemplate = {
  employeeId: number;
  templateData: string;
  templateVersion: string;
  lastUpdated: string;
};

export type FaceProfile = {
  id?: number;
  employeeId: number;
  employeeCode?: string | null;
  employeeName: string;
  embedding: string;
  createdAt: string;
  updatedAt: string;
};

export type EmployeeFace = {
  id?: number;
  employeeId: number;
  employeeCode?: string | null;
  employeeName: string;
  faceEmbedding: string;
  faceImagePath?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LuxandFaceRegistration = {
  id?: number;
  personName: string;
  luxandPersonId?: string | null;
  collectionName: string;
  apiResponseJson: string;
  createdAt: string;
};

export type FingerprintTemplate = {
  employeeId: number;
  fingerType: string;
  templateData: string;
  templateVersion: string;
  lastUpdated: string;
};

export type AttendanceQueueItem = {
  localId: string;
  employeeId: number;
  deviceId: number;
  attendanceType: AttendanceType;
  verificationType: VerificationType;
  attendanceTime: string;
  photoPath: string;
  photoUrl?: string | null;
  syncStatus: SyncStatus;
  attempts: number;
  lastError?: string | null;
  createdAt: string;
  updatedAt: string;
};

export type DeviceSyncResponse = {
  serverTime: string;
  employees: {
    createdOrUpdated: Employee[];
    deleted: number[];
  };
  faceTemplates: {
    createdOrUpdated: FaceTemplate[];
    deleted: number[];
  };
  fingerprintTemplates: {
    createdOrUpdated: FingerprintTemplate[];
    deleted: Array<{ employeeId: number; fingerType: string }>;
  };
};

export type CapturedPhoto = {
  path: string;
  width?: number;
  height?: number;
  capturedAt: string;
};

export type BiometricMatch = {
  employeeId: number;
  score: number;
  verificationType: VerificationType;
};

export type FaceScanDetailRow = {
  label: string;
  value: string;
};

/** UI-friendly face scan outcome shown on idle / success / failed screens. */
export type FaceScanDisplay = {
  status: 'SUCCESS' | 'FAILED';
  summary: string;
  scannedAt: string;
  details: FaceScanDetailRow[];
};

export type FaceIdentifyResult = {
  match: BiometricMatch | null;
  photoPath: string;
  templateCount: number;
};

export type TerminalError = {
  code: TerminalErrorCode;
  message: string;
  recoverable: boolean;
};
