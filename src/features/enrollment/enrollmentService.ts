import { terminalRepository } from '../../database/terminalRepository';
import { FaceRecognition } from '../../native/FaceRecognition';
import { Fingerprint } from '../../native/Fingerprint';
import { biometricApi } from '../../services/biometricApi';
import type { FingerprintTemplate } from '../../types/domain';
import { faceScanLogger } from '../../utils/faceScanLogger';
import { nowIso } from '../../utils/time';

export const enrollmentService = {
  async deleteFace(employeeId: number) {
    await terminalRepository.deleteEmployeeFaces([employeeId]);
    await FaceRecognition.deleteTemplate(employeeId);
  },

  async deleteEmployee(employeeId: number) {
    await terminalRepository.deleteEmployees([employeeId]);
    await terminalRepository.deleteEmployeeFaces([employeeId]);
    try {
      await FaceRecognition.deleteTemplate(employeeId);
    } catch (e) {
      console.warn('FaceRecognition deleteTemplate error:', e);
    }
  },

  async enrollFingerprint(employeeId: number, fingerType: string) {
    const result = await Fingerprint.enrollFingerprint(employeeId, fingerType);
    const template: FingerprintTemplate = {
      employeeId,
      fingerType,
      templateData: result.templateData,
      templateVersion: result.templateVersion,
      lastUpdated: nowIso(),
    };
    await terminalRepository.upsertFingerprintTemplates([template]);
    try {
      await biometricApi.uploadFingerprintTemplate(template);
    } catch (error) {
      faceScanLogger.error(
        'Fingerprint template upload failed, keeping local copy only',
        error,
      );
    }
    return template;
  },
};
