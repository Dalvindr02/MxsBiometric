import type {DeviceSyncResponse} from '../types/domain';
import {apiClient} from './apiClient';

export const syncApi = {
  async syncDeviceData(deviceId: number, lastSyncTime: string) {
    const response = await apiClient.get<DeviceSyncResponse>('/api/device/sync', {
      params: {deviceId, lastSyncTime},
    });
    return response.data;
  },
};
