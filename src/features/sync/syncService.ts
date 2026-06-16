import NetInfo from '@react-native-community/netinfo';
import { attendanceApi } from '../../services/attendanceApi';
import { photoStorageService } from '../../services/photoStorageService';
import { secureDeviceStorage } from '../../services/secureDeviceStorage';
import { syncApi } from '../../services/syncApi';
import { terminalRepository } from '../../database/terminalRepository';
import { oldestSyncTime } from '../../utils/time';
import { TerminalAppError } from '../../utils/errors';

const getLastSyncTime = async () => {
  const employeeSync = await terminalRepository.getMetadata('lastEmployeeSync');
  const templateSync = await terminalRepository.getMetadata('lastTemplateSync');
  return (
    [employeeSync, templateSync].filter(Boolean).sort()[0] ?? oldestSyncTime
  );
};

export const syncService = {
  async syncEmployeesAndTemplates() {
    const credentials = secureDeviceStorage.getCredentials();
    if (!credentials) {
      throw new TerminalAppError(
        'AUTHENTICATION_FAILURE',
        'Device is not registered.',
        false,
      );
    }

    const lastSyncTime = await getLastSyncTime();
    const response = await syncApi.syncDeviceData(
      credentials.deviceId,
      lastSyncTime,
    );

    await terminalRepository.upsertEmployees(
      response.employees.createdOrUpdated,
    );
    await terminalRepository.deleteEmployees(response.employees.deleted);
    await terminalRepository.upsertFaceTemplates(
      response.faceTemplates.createdOrUpdated,
    );
    await terminalRepository.upsertEmployeeFaces(
      await Promise.all(
        response.faceTemplates.createdOrUpdated.map(async template => {
          const employee = await terminalRepository.getEmployee(
            template.employeeId,
          );
          return {
            employeeId: template.employeeId,
            employeeName: employee?.name ?? 'Unknown',
            employeeCode: employee?.employeeCode ?? null,
            faceEmbedding: template.templateData,
            faceImagePath: null,
            createdAt: template.lastUpdated,
            updatedAt: template.lastUpdated,
          };
        }),
      ),
    );
    await terminalRepository.deleteFaceTemplates(
      response.faceTemplates.deleted,
    );
    await terminalRepository.deleteEmployeeFaces(
      response.faceTemplates.deleted,
    );
    await terminalRepository.upsertFingerprintTemplates(
      response.fingerprintTemplates.createdOrUpdated,
    );
    await terminalRepository.deleteFingerprintTemplates(
      response.fingerprintTemplates.deleted,
    );
    await terminalRepository.setMetadata(
      'lastEmployeeSync',
      response.serverTime,
    );
    await terminalRepository.setMetadata(
      'lastTemplateSync',
      response.serverTime,
    );
    return response;
  },

  async syncAttendanceQueue() {
    const network = await NetInfo.fetch();
    const online =
      Boolean(network.isConnected) && network.isInternetReachable !== false;
    if (!online) {
      throw new TerminalAppError(
        'OFFLINE',
        'Offline. Attendance remains queued.',
      );
    }

    const items = await terminalRepository.getPendingAttendance();
    for (const item of items) {
      try {
        await terminalRepository.updateAttendanceStatus(
          item.localId,
          'UPLOADING_PHOTO',
        );
        const photoUrl =
          item.photoUrl ??
          (await photoStorageService.uploadAttendancePhoto(item.photoPath));
        await terminalRepository.updateAttendanceStatus(
          item.localId,
          'SUBMITTING',
          { photoUrl },
        );
        await attendanceApi.submitAttendance(item, photoUrl);
        await terminalRepository.updateAttendanceStatus(
          item.localId,
          'SYNCED',
          {
            photoUrl,
            lastError: null,
          },
        );
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Sync failed';
        await terminalRepository.updateAttendanceStatus(
          item.localId,
          'FAILED',
          {
            attempts: item.attempts + 1,
            lastError: message,
          },
        );
      }
    }
    await terminalRepository.setMetadata(
      'lastAttendanceSync',
      new Date().toISOString(),
    );
  },

  async runFullSync() {
    await this.syncEmployeesAndTemplates();
    await this.syncAttendanceQueue();
  },
};
