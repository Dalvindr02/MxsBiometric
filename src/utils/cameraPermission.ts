import {PermissionsAndroid, Platform} from 'react-native';

/**
 * Ensures CAMERA is granted from the main React activity before any face flow.
 * Permission dialogs must never run inside FaceCaptureActivity while lock task is active.
 */
export const ensureCameraPermission = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') {
    return true;
  }

  const alreadyGranted = await PermissionsAndroid.check(
    PermissionsAndroid.PERMISSIONS.CAMERA,
  );
  if (alreadyGranted) {
    return true;
  }

  const result = await PermissionsAndroid.request(
    PermissionsAndroid.PERMISSIONS.CAMERA,
    {
      title: 'Camera access',
      message: 'The attendance terminal needs the camera for face recognition and enrollment.',
      buttonPositive: 'Allow',
      buttonNegative: 'Deny',
    },
  );

  return result === PermissionsAndroid.RESULTS.GRANTED;
};
