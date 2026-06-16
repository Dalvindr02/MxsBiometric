import type {AttendanceQueueItem} from '../types/domain';
import {apiClient} from './apiClient';

type AttendanceRequest = {
  employeeId: number;
  deviceId: number;
  verificationType: string;
  photoUrl: string;
};

const toAttendanceRequest = (item: AttendanceQueueItem, photoUrl: string): AttendanceRequest => ({
  employeeId: item.employeeId,
  deviceId: item.deviceId,
  verificationType: item.verificationType,
  photoUrl,
});

export const attendanceApi = {
  async submitAttendance(item: AttendanceQueueItem, photoUrl: string) {
    const endpoint =
      item.attendanceType === 'CHECK_IN'
        ? '/api/attendance/checkin'
        : '/api/attendance/checkout';
    await apiClient.post(endpoint, toAttendanceRequest(item, photoUrl));
  },
};
