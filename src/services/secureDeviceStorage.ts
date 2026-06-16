import {createMMKV} from 'react-native-mmkv';
import type {DeviceCredentials} from '../types/domain';

const storage = createMMKV({
  id: 'mxs-biometric-secure-device',
  encryptionKey: 'mxs-device-store',
});

const keys = {
  deviceId: 'deviceId',
  deviceToken: 'deviceToken',
  apiKey: 'apiKey',
};

export const secureDeviceStorage = {
  getCredentials(): DeviceCredentials | null {
    const deviceId = storage.getNumber(keys.deviceId);
    const deviceToken = storage.getString(keys.deviceToken);
    const apiKey = storage.getString(keys.apiKey);

    if (!deviceId || !deviceToken || !apiKey) {
      return null;
    }

    return {deviceId, deviceToken, apiKey};
  },

  setCredentials(credentials: DeviceCredentials) {
    storage.set(keys.deviceId, credentials.deviceId);
    storage.set(keys.deviceToken, credentials.deviceToken);
    storage.set(keys.apiKey, credentials.apiKey);
  },

  clearCredentials() {
    storage.remove(keys.deviceId);
    storage.remove(keys.deviceToken);
    storage.remove(keys.apiKey);
  },
};
