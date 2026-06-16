import { terminalRepository } from '../../database/terminalRepository';
import { FaceRecognition } from '../../native/FaceRecognition';
import { Fingerprint } from '../../native/Fingerprint';
import { photoStorageService } from '../../services/photoStorageService';
import { secureDeviceStorage } from '../../services/secureDeviceStorage';
import {
  BYPASS_DEVICE_CREDENTIALS,
  isRegisterDeviceBypassEnabled,
} from '../../config/runtimeFlags';
import type {
  AttendanceQueueItem,
  AttendanceType,
  BiometricMatch,
  FaceIdentifyResult,
} from '../../types/domain';
import { TerminalAppError } from '../../utils/errors';
import { createLocalId } from '../../utils/ids';
import { nowIso } from '../../utils/time';
import { syncService } from '../sync/syncService';
import { faceScanLogger } from '../../utils/faceScanLogger';

const createQueueItem = (
  match: BiometricMatch,
  attendanceType: AttendanceType,
  deviceId: number,
  photoPath: string,
): AttendanceQueueItem => {
  const timestamp = nowIso();
  return {
    localId: createLocalId('att'),
    employeeId: match.employeeId,
    deviceId,
    attendanceType,
    verificationType: match.verificationType,
    attendanceTime: timestamp,
    photoPath,
    syncStatus: 'PENDING',
    attempts: 0,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
};

export const attendanceService = {
  async identifyByFace() {
    faceScanLogger.info('Starting face identification');

    faceScanLogger.info('Opening camera for identification capture');
    const photo = await FaceRecognition.captureFace();
    faceScanLogger.info('Identification photo captured', { path: photo.path });

    faceScanLogger.info('Generating face embedding');
    const profiles = await terminalRepository.listFaceProfiles();
    faceScanLogger.info('Loaded local face profiles', {
      count: profiles.length,
    });

    if (profiles.length === 0) {
      faceScanLogger.fail('No face profiles available for matching.');
      return {
        match: null,
        photoPath: photo.path,
        templateCount: 0,
      } satisfies FaceIdentifyResult;
    }

    const embedding = await FaceRecognition.generateEmbedding(photo.path);

    faceScanLogger.info('Matching against local profiles');
    const match = await FaceRecognition.verifyFace(
      embedding,
      profiles.map(profile => ({
        employeeId: profile.employeeId,
        templateData: profile.embedding,
        templateVersion: 'face-v1',
        lastUpdated: profile.updatedAt,
      })),
    );
    if (match) {
      faceScanLogger.success('Face matched', {
        employeeId: match.employeeId,
        score: match.score,
        verificationType: match.verificationType,
      });
    } else {
      faceScanLogger.fail('No matching face template found', {
        templateCount: profiles.length,
      });
    }
    return {
      match,
      photoPath: photo.path,
      templateCount: profiles.length,
    } satisfies FaceIdentifyResult;
  },

  async identifyByPhoto(photoPath: string) {
    faceScanLogger.info('Starting face identification from captured photo');
    const profiles = await terminalRepository.listFaceProfiles();
    faceScanLogger.info('Loaded local face profiles', {
      count: profiles.length,
    });

    if (profiles.length === 0) {
      faceScanLogger.fail('No face profiles available for matching.');
      return {
        match: null,
        photoPath,
        templateCount: 0,
      } satisfies FaceIdentifyResult;
    }

    faceScanLogger.info('Generating face embedding');
    const embedding = await FaceRecognition.generateEmbedding(photoPath);

    faceScanLogger.info('Matching against local profiles');
    const match = await FaceRecognition.verifyFace(
      embedding,
      profiles.map(profile => ({
        employeeId: profile.employeeId,
        templateData: profile.embedding,
        templateVersion: 'face-v1',
        lastUpdated: profile.updatedAt,
      })),
    );
    if (match) {
      faceScanLogger.success('Face matched', {
        employeeId: match.employeeId,
        score: match.score,
        verificationType: match.verificationType,
      });
    } else {
      faceScanLogger.fail('No matching face template found', {
        templateCount: profiles.length,
      });
    }

    return {
      match,
      photoPath,
      templateCount: profiles.length,
    } satisfies FaceIdentifyResult;
  },

  async identifyByFingerprint() {
    const templates = await terminalRepository.listFingerprintTemplates();
    return Fingerprint.verifyFingerprint(templates);
  },

  async createAttendance(
    match: BiometricMatch,
    attendanceType: AttendanceType,
    options?: { capturePhotoPath?: string },
  ) {
    faceScanLogger.info('Creating attendance record', {
      employeeId: match.employeeId,
      attendanceType,
    });
    const credentials =
      secureDeviceStorage.getCredentials() ??
      (isRegisterDeviceBypassEnabled() ? BYPASS_DEVICE_CREDENTIALS : null);
    if (!credentials) {
      throw new TerminalAppError(
        'AUTHENTICATION_FAILURE',
        'Device is not registered.',
        false,
      );
    }

    const employee = await terminalRepository.getEmployee(match.employeeId);
    if (!employee?.active) {
      throw new TerminalAppError(
        'UNKNOWN',
        'Matched employee is inactive or missing.',
      );
    }

    const sourcePhotoPath = options?.capturePhotoPath;
    const storedPhoto = sourcePhotoPath
      ? await photoStorageService.compressAndPersist(
        sourcePhotoPath,
        match.employeeId,
      )
      : await (async () => {
        faceScanLogger.info('Opening camera for attendance photo');
        const photo = await FaceRecognition.captureFace();
        return photoStorageService.compressAndPersist(
          photo.path,
          match.employeeId,
        );
      })();
    const queueItem = createQueueItem(
      match,
      attendanceType,
      credentials.deviceId,
      storedPhoto.path,
    );
    await terminalRepository.insertAttendance(queueItem);
    faceScanLogger.success('Attendance queued locally', {
      employeeId: employee.employeeId,
      employeeName: employee.name,
      attendanceType,
      localId: queueItem.localId,
      photoPath: storedPhoto.path,
      syncStatus: queueItem.syncStatus,
    });
    syncService.syncAttendanceQueue().catch(() => undefined);
    return { employee, queueItem };
  },
};
