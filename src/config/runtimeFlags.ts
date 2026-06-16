import type {DeviceCredentials} from '../types/domain';

export const TEMPORARY_BYPASS_REGISTER_DEVICE = true;

export const BYPASS_DEVICE_CREDENTIALS: DeviceCredentials = {
  deviceId: -1,
  deviceToken: 'temporary-register-device-bypass',
  apiKey: 'temporary-register-device-bypass',
};

export const isRegisterDeviceBypassEnabled = () => TEMPORARY_BYPASS_REGISTER_DEVICE;
