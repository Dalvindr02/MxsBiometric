import type {FaceTemplate, FingerprintTemplate} from '../types/domain';
import {apiClient} from './apiClient';

export const biometricApi = {
  async uploadFaceTemplate(template: FaceTemplate) {
    await apiClient.post('/api/biometric/face', template);
  },

  async uploadFingerprintTemplate(template: FingerprintTemplate) {
    await apiClient.post('/api/biometric/fingerprint', template);
  },
};
