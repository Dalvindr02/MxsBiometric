import type {
  AttendanceType,
  BiometricMatch,
  Employee,
  FaceScanDisplay,
  FaceScanDetailRow,
} from '../types/domain';
import {nowIso} from './time';

const row = (label: string, value: string | number | null | undefined): FaceScanDetailRow => ({
  label,
  value: value === null || value === undefined || value === '' ? '—' : String(value),
});

export const buildFaceScanFailedDisplay = (
  summary: string,
  details: FaceScanDetailRow[],
): FaceScanDisplay => ({
  status: 'FAILED',
  summary,
  scannedAt: nowIso(),
  details,
});

export const buildFaceNotRecognizedDisplay = (templateCount: number, photoPath: string): FaceScanDisplay =>
  buildFaceScanFailedDisplay('Face not recognized', [
    row('Result', 'NO_MATCH'),
    row('Templates on device', templateCount),
    row('Capture photo', photoPath),
  ]);

export const buildFaceMatchDisplay = (
  match: BiometricMatch,
  employee: Employee | null,
  photoPath: string,
  templateCount: number,
): FaceScanDisplay => ({
  status: 'SUCCESS',
  summary: employee
    ? `Matched: ${employee.name} (${employee.employeeCode})`
    : `Matched employee ID ${match.employeeId}`,
  scannedAt: nowIso(),
  details: [
    row('Result', 'MATCHED'),
    row('Employee ID', match.employeeId),
    row('Employee code', employee?.employeeCode),
    row('Name', employee?.name),
    row('Department', employee?.department),
    row('Match score', `${(match.score * 100).toFixed(1)}%`),
    row('Verification', match.verificationType),
    row('Templates on device', templateCount),
    row('Capture photo', photoPath),
  ],
});

export const buildAttendanceSuccessDisplay = (
  match: BiometricMatch,
  employee: Employee,
  attendanceType: AttendanceType,
  attendanceTime: string,
  localId: string,
  photoPath: string,
  templateCount: number,
  capturePhotoPath: string,
): FaceScanDisplay => ({
  status: 'SUCCESS',
  summary: `Attendance saved for ${employee.name}`,
  scannedAt: nowIso(),
  details: [
    row('Result', 'ATTENDANCE_RECORDED'),
    row('Employee ID', employee.employeeId),
    row('Employee code', employee.employeeCode),
    row('Name', employee.name),
    row('Match score', `${(match.score * 100).toFixed(1)}%`),
    row('Attendance type', attendanceType),
    row('Attendance time', attendanceTime),
    row('Queue local ID', localId),
    row('Photo path', photoPath),
    row('Identify capture', capturePhotoPath),
    row('Templates on device', templateCount),
    row('Sync status', 'PENDING'),
  ],
});
