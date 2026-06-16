import type {DeviceRegistrationRequest, DeviceRegistrationResponse} from '../types/domain';
import {apiClient} from './apiClient';

export const deviceApi = {
  async registerDevice(request: DeviceRegistrationRequest) {
    const response = await apiClient.post<DeviceRegistrationResponse>(
      '/api/devices/register',
      request,
      {
        headers: {'X-API-Key': request.apiKey},
      },
    );
    return response.data;
  },
};
