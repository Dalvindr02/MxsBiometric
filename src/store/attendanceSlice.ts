import { createAsyncThunk, createSlice, PayloadAction } from '@reduxjs/toolkit';
import { attendanceService } from '../features/attendance/attendanceService';
import type { AttendanceType, BiometricMatch, Employee, FaceScanDisplay } from '../types/domain';
import { normalizeError } from '../utils/errors';
import { buildAttendanceSuccessDisplay, buildFaceScanFailedDisplay } from '../utils/faceScanDisplay';

type AttendanceResult = {
  employee: Employee;
  attendanceType: AttendanceType;
  verificationType: string;
  attendanceTime: string;
  matchScore: number;
  localId: string;
  photoPath: string;
  faceScanDisplay: FaceScanDisplay;
};

type AttendanceState = {
  scanning: boolean;
  scanStatusMessage: string | null;
  result: AttendanceResult | null;
  error: string | null;
  lastFaceScanDisplay: FaceScanDisplay | null;
};

const initialState: AttendanceState = {
  scanning: false,
  scanStatusMessage: null,
  result: null,
  error: null,
  lastFaceScanDisplay: null,
};

export const createAttendance = createAsyncThunk(
  'attendance/create',
  async (payload: {
    match: BiometricMatch;
    attendanceType: AttendanceType;
    verificationType: string,
    capturePhotoPath?: string;
    templateCount: number;
  }) => {
    const response = await attendanceService.createAttendance(
      payload.match,
      payload.attendanceType,
      { capturePhotoPath: payload.capturePhotoPath },
    );
    const faceScanDisplay = buildAttendanceSuccessDisplay(
      payload.match,
      response.employee,
      payload.attendanceType,
      response.queueItem.attendanceTime,
      response.queueItem.localId,
      response.queueItem.photoPath,
      payload.templateCount,
      payload.capturePhotoPath ?? '',
    );
    return {
      employee: response.employee,
      attendanceType: payload.attendanceType,
      verificationType: payload.match.verificationType,
      attendanceTime: response.queueItem.attendanceTime,
      matchScore: payload.match.score,
      localId: response.queueItem.localId,
      photoPath: response.queueItem.photoPath,
      faceScanDisplay,
    };
  },
);

export const attendanceSlice = createSlice({
  name: 'attendance',
  initialState,
  reducers: {
    setScanning(state, action: PayloadAction<boolean>) {
      state.scanning = action.payload;
      if (!action.payload) {
        state.scanStatusMessage = null;
      }
    },
    setScanStatusMessage(state, action: PayloadAction<string | null>) {
      state.scanStatusMessage = action.payload;
    },
    setLastFaceScanDisplay(state, action: PayloadAction<FaceScanDisplay | null>) {
      state.lastFaceScanDisplay = action.payload;
    },
    clearAttendanceResult(state) {
      state.result = null;
      state.error = null;
      state.scanStatusMessage = null;
    },
    setAttendanceError(state, action: PayloadAction<string>) {
      state.error = action.payload;
      state.result = null;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(createAttendance.pending, state => {
        state.error = null;
        state.scanStatusMessage = 'Saving attendance…';
      })
      .addCase(createAttendance.fulfilled, (state, action) => {
        state.scanning = false;
        state.scanStatusMessage = null;
        state.error = null;
        state.result = action.payload;
        state.lastFaceScanDisplay = action.payload.faceScanDisplay;
      })
      .addCase(createAttendance.rejected, (state, action) => {
        state.scanning = false;
        state.scanStatusMessage = null;
        const message = normalizeError(action.error).message;
        state.error = message;
        state.lastFaceScanDisplay = buildFaceScanFailedDisplay('Attendance could not be saved', [
          { label: 'Result', value: 'SAVE_FAILED' },
          { label: 'Error', value: message },
        ]);
      });
  },
});

export const {
  setScanning,
  setScanStatusMessage,
  setLastFaceScanDisplay,
  clearAttendanceResult,
  setAttendanceError,
} = attendanceSlice.actions;
export default attendanceSlice.reducer;
