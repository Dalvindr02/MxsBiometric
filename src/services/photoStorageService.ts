import RNFS from 'react-native-fs';
import ImageResizer from 'react-native-image-resizer';
import {apiClient} from './apiClient';
import {TerminalAppError} from '../utils/errors';
import {nowIso} from '../utils/time';

const toFileUri = (path: string) =>
  path.startsWith('file://') ? path : `file://${path}`;

const toPlainPath = (path: string) => path.replace(/^file:\/\//, '');

export const photoStorageService = {
  async compressAndPersist(sourcePath: string, employeeId: number) {
    const plainSource = toPlainPath(sourcePath);
    const exists = await RNFS.exists(plainSource);
    if (!exists) {
      throw new TerminalAppError(
        'STORAGE_FAILURE',
        `Attendance photo not found at ${plainSource}`,
      );
    }

    const compressed = await ImageResizer.createResizedImage(
      toFileUri(plainSource),
      1280,
      720,
      'JPEG',
      75,
      0,
      RNFS.DocumentDirectoryPath,
    );

    const fileName = `attendance_${employeeId}_${Date.now()}.jpg`;
    const targetPath = `${RNFS.DocumentDirectoryPath}/${fileName}`;
    const compressedPath = toPlainPath(compressed.uri);

    if (compressedPath !== targetPath) {
      const compressedExists = await RNFS.exists(compressedPath);
      if (compressedExists) {
        await RNFS.copyFile(compressedPath, targetPath);
        await RNFS.unlink(compressedPath).catch(() => undefined);
      }
    }

    return {
      path: targetPath,
      capturedAt: nowIso(),
    };
  },

  async uploadAttendancePhoto(photoPath: string) {
    const exists = await RNFS.exists(photoPath);
    if (!exists) {
      throw new TerminalAppError('STORAGE_FAILURE', 'Attendance photo is missing.');
    }

    const form = new FormData();
    form.append('file', {
      uri: photoPath.startsWith('file://') ? photoPath : `file://${photoPath}`,
      name: photoPath.split('/').pop() ?? 'attendance.jpg',
      type: 'image/jpeg',
    } as any);

    const response = await apiClient.post<{photoUrl: string}>(
      '/api/storage/attendance-photo',
      form,
      {headers: {'Content-Type': 'multipart/form-data'}},
    );
    return response.data.photoUrl;
  },
};
