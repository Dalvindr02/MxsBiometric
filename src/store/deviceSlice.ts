import {createAsyncThunk, createSlice, PayloadAction} from '@reduxjs/toolkit';
import {deviceRegistrationService} from '../features/device/deviceRegistrationService';
import type {DeviceRegistrationRequest, TerminalMode} from '../types/domain';
import {normalizeError} from '../utils/errors';

type DeviceState = {
  bootstrapped: boolean;
  isRegistered: boolean;
  deviceId: number | null;
  mode: TerminalMode;
  adminUnlocked: boolean;
  loading: boolean;
  error: string | null;
};

const initialState: DeviceState = {
  bootstrapped: false,
  isRegistered: false,
  deviceId: null,
  mode: 'DEVICE',
  adminUnlocked: false,
  loading: false,
  error: null,
};

export const bootstrapDevice = createAsyncThunk('device/bootstrap', async () => {
  return deviceRegistrationService.bootstrap();
});

export const registerDevice = createAsyncThunk(
  'device/register',
  async (request: DeviceRegistrationRequest) => {
    return deviceRegistrationService.register(request);
  },
);

export const deviceSlice = createSlice({
  name: 'device',
  initialState,
  reducers: {
    setMode(state, action: PayloadAction<TerminalMode>) {
      state.mode = action.payload;
    },
    unlockAdmin(state) {
      state.adminUnlocked = true;
      state.mode = 'ENROLLMENT';
    },
    lockAdmin(state) {
      state.adminUnlocked = false;
      state.mode = 'DEVICE';
    },
    clearDeviceError(state) {
      state.error = null;
    },
  },
  extraReducers: builder => {
    builder
      .addCase(bootstrapDevice.pending, state => {
        state.loading = true;
      })
      .addCase(bootstrapDevice.fulfilled, (state, action) => {
        state.bootstrapped = true;
        state.loading = false;
        state.isRegistered = Boolean(action.payload);
        state.deviceId = action.payload?.deviceId ?? null;
      })
      .addCase(bootstrapDevice.rejected, (state, action) => {
        state.bootstrapped = true;
        state.loading = false;
        state.error = normalizeError(action.error).message;
      })
      .addCase(registerDevice.pending, state => {
        state.loading = true;
        state.error = null;
      })
      .addCase(registerDevice.fulfilled, (state, action) => {
        state.loading = false;
        state.isRegistered = true;
        state.deviceId = action.payload.deviceId;
      })
      .addCase(registerDevice.rejected, (state, action) => {
        state.loading = false;
        state.error = normalizeError(action.error).message;
      });
  },
});

export const {setMode, unlockAdmin, lockAdmin, clearDeviceError} = deviceSlice.actions;
export default deviceSlice.reducer;
