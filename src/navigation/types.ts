export type RootStackParamList = {
  Splash: undefined;
  DeviceRegistration: undefined;
  DeviceLogin: undefined;
  AttendanceIdle: undefined;
  AttendanceSuccess: undefined;
  AttendanceFailed: undefined;
  FaceScan: {
    onResult: (photoPath: string) => void;
    onCancel?: () => void;
  };
  FaceVerification: {
    onResult: (photoPath: string) => void;
    onCancel?: () => void;
  };
  AdminLogin: undefined;
  EmployeeFaceManagement: undefined;
  EmployeeList: undefined;
  AttendanceRecords: undefined;
  EmployeeEnrollment: { employeeId?: number } | undefined;
  AddFace: { employeeId: number } | undefined;
  SyncStatus: undefined;
  DeviceSettings: undefined;
  ScanFaceVerification: { attendanceType: 'CHECK_IN' | 'CHECK_OUT' };
};
