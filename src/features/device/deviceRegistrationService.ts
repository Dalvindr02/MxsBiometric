import {initializeDatabase} from '../../database/sqlite';
import {terminalRepository} from '../../database/terminalRepository';
import {deviceApi} from '../../services/deviceApi';
import {secureDeviceStorage} from '../../services/secureDeviceStorage';
import type {DeviceRegistrationRequest} from '../../types/domain';

export const deviceRegistrationService = {
  async bootstrap() {
    await initializeDatabase();
    return secureDeviceStorage.getCredentials();
  },

  async register(request: DeviceRegistrationRequest) {
    const response = await deviceApi.registerDevice(request);
    secureDeviceStorage.setCredentials({
      deviceId: response.deviceId,
      deviceToken: response.deviceToken,
      apiKey: response.apiKey,
    });
    await terminalRepository.setDeviceConfiguration('deviceCode', response.deviceCode);
    await terminalRepository.setDeviceConfiguration('registeredAt', response.registeredAt);
    return response;
  },
};
