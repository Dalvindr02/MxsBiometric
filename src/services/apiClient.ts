import axios, {AxiosError, InternalAxiosRequestConfig} from 'axios';
import {secureDeviceStorage} from './secureDeviceStorage';
import {TerminalAppError} from '../utils/errors';

export const API_BASE_URL = 'https://apimaxxstation.maxxmann.info';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const credentials = secureDeviceStorage.getCredentials();
  if (credentials) {
    config.headers.Authorization = `Bearer ${credentials.deviceToken}`;
    config.headers['X-API-Key'] = credentials.apiKey;
    config.headers['X-Device-Id'] = String(credentials.deviceId);
  }
  return config;
});

apiClient.interceptors.response.use(
  response => response,
  async (error: AxiosError) => {
    if (!error.response) {
      throw new TerminalAppError('OFFLINE', 'Network unavailable. Data will sync later.');
    }

    if (error.response.status === 401 || error.response.status === 403) {
      secureDeviceStorage.clearCredentials();
      throw new TerminalAppError(
        'AUTHENTICATION_FAILURE',
        'Device authentication failed. Re-register this terminal.',
        false,
      );
    }

    if (error.response.status >= 500) {
      throw new TerminalAppError('SYNC_FAILURE', 'Backend is unavailable. Retry scheduled.');
    }

    throw error;
  },
);
