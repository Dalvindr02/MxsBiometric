import {createAsyncThunk, createSlice} from '@reduxjs/toolkit';
import {syncService} from '../features/sync/syncService';
import {normalizeError} from '../utils/errors';

type SyncState = {
  running: boolean;
  lastEmployeeSync: string | null;
  lastTemplateSync: string | null;
  lastAttendanceSync: string | null;
  pendingAttendanceCount: number;
  lastError: string | null;
};

const initialState: SyncState = {
  running: false,
  lastEmployeeSync: null,
  lastTemplateSync: null,
  lastAttendanceSync: null,
  pendingAttendanceCount: 0,
  lastError: null,
};

export const runFullSync = createAsyncThunk('sync/runFullSync', async () => {
  await syncService.runFullSync();
  return new Date().toISOString();
});

export const runAttendanceSync = createAsyncThunk('sync/runAttendanceSync', async () => {
  await syncService.syncAttendanceQueue();
  return new Date().toISOString();
});

export const syncSlice = createSlice({
  name: 'sync',
  initialState,
  reducers: {},
  extraReducers: builder => {
    builder
      .addCase(runFullSync.pending, state => {
        state.running = true;
        state.lastError = null;
      })
      .addCase(runFullSync.fulfilled, (state, action) => {
        state.running = false;
        state.lastEmployeeSync = action.payload;
        state.lastTemplateSync = action.payload;
        state.lastAttendanceSync = action.payload;
      })
      .addCase(runFullSync.rejected, (state, action) => {
        state.running = false;
        state.lastError = normalizeError(action.error).message;
      })
      .addCase(runAttendanceSync.pending, state => {
        state.running = true;
      })
      .addCase(runAttendanceSync.fulfilled, (state, action) => {
        state.running = false;
        state.lastAttendanceSync = action.payload;
      })
      .addCase(runAttendanceSync.rejected, (state, action) => {
        state.running = false;
        state.lastError = normalizeError(action.error).message;
      });
  },
});

export default syncSlice.reducer;
