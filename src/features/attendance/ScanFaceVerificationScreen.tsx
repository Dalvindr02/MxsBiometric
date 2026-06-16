import React from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Camera,
  useCameraDevice,
  useCameraPermission,
} from 'react-native-vision-camera';
import { RootStackParamList } from '../../navigation/types';
import { TerminalLayout } from '../../components/TerminalLayout';
import { TerminalButton } from '../../components/TerminalButton';
import { terminalRepository } from '../../database/terminalRepository';
import { attendanceService } from './attendanceService';
import { luxandFaceApi } from '../../services/luxandFaceApi';
import { Kiosk } from '../../native/Kiosk';
import { faceScanLogger } from '../../utils/faceScanLogger';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
type Props = NativeStackScreenProps<RootStackParamList, 'ScanFaceVerification'>;

type VerificationStatus =
  | 'PERMISSION_CHECK'
  | 'IDLE'
  | 'CAPTURING'
  | 'LOCAL_MATCHING'
  | 'LUXAND_VERIFYING'
  | 'SUCCESS'
  | 'FAILED';

export const ScanFaceVerificationScreen = ({ route, navigation }: Props) => {
  const { attendanceType } = route.params;

  // Camera settings
  const cameraRef = React.useRef<Camera>(null);
  const { hasPermission, requestPermission } = useCameraPermission();
  const device = useCameraDevice('front');

  // Flow State
  const [status, setStatus] = React.useState<VerificationStatus>('PERMISSION_CHECK');
  const [capturedPhoto, setCapturedPhoto] = React.useState<string | null>(null);
  const [matchedEmployee, setMatchedEmployee] = React.useState<any | null>(null);
  const [matchScore, setMatchScore] = React.useState<number>(0);
  const [errorDetails, setErrorDetails] = React.useState<string | null>(null);

  // Debugging & Console Logs State
  const [logs, setLogs] = React.useState<string[]>([]);
  const [rawApiResponse, setRawApiResponse] = React.useState<any>(null);

  // Animations
  const scanLineAnim = React.useRef(new Animated.Value(0)).current;
  const pulseAnim = React.useRef(new Animated.Value(1)).current;
  const opacityAnim = React.useRef(new Animated.Value(0)).current;

  // Add line to logger
  const logInfo = React.useCallback((msg: string, level: 'info' | 'success' | 'warn' | 'error' = 'info') => {
    const time = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, `[${time}] ${msg}`]);
    if (level === 'success') faceScanLogger.success(msg);
    else if (level === 'warn') faceScanLogger.warn(msg);
    else if (level === 'error') faceScanLogger.error(msg, new Error(msg));
    else faceScanLogger.info(msg);
  }, []);

  // Request Permissions & Kiosk Mode
  React.useEffect(() => {
    Kiosk.enterKioskMode().catch(() => undefined);
    checkCameraPermission();

    // Start UI Animations
    Animated.loop(
      Animated.sequence([
        Animated.timing(scanLineAnim, {
          toValue: 1,
          duration: 2500,
          useNativeDriver: true,
        }),
        Animated.timing(scanLineAnim, {
          toValue: 0,
          duration: 2500,
          useNativeDriver: true,
        }),
      ])
    ).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.15,
          duration: 1200,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1.0,
          duration: 1200,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const checkCameraPermission = async () => {
    if (hasPermission) {
      setStatus('IDLE');
    } else {
      const granted = await requestPermission();
      if (granted) {
        setStatus('IDLE');
      } else {
        logInfo('Camera permission denied.', 'error');
        setStatus('FAILED');
        setErrorDetails('Camera permission denied. Please allow camera access in Settings.');
      }
    }
  };

  const handleCapture = async () => {
    if (!cameraRef.current) {
      logInfo('Camera is not ready yet.', 'warn');
      return;
    }

    try {
      setStatus('CAPTURING');
      logInfo('Capturing face image…');

      const photo = await cameraRef.current.takePhoto({
        flash: 'off',
      });

      const photoPath = photo.path;
      setCapturedPhoto(photoPath);
      logInfo(`Face photo captured: ${photoPath}`, 'success');
      console.log('Captured Verification Image:', photoPath);

      // Advance to local offline matching
      await performVerification(photoPath);
    } catch (err: any) {
      const msg = err?.message || String(err);
      logInfo(`Camera capture failed: ${msg}`, 'error');
      setStatus('FAILED');
      setErrorDetails(`Camera capture failed: ${msg}`);
    }
  };

  const performVerification = async (photoPath: string) => {
    try {
      setStatus('LOCAL_MATCHING');
      logInfo('Loading local face profiles from SQLite...');

      // ── Step 1: Get all employees with a Luxand UUID from SQLite ──────
      const allEmployees = await terminalRepository.listActiveEmployees();
      logInfo(`Loaded ${allEmployees.length} active employees.`);

      // ── Step 2: Get all face templates to find who has Luxand UUID ────
      const faceTemplates = await terminalRepository.listFaceTemplates();
      logInfo(`Loaded ${faceTemplates.length} face templates.`);

      if (faceTemplates.length === 0) {
        logInfo('No face templates found. Please register employees first.', 'error');
        setStatus('FAILED');
        setErrorDetails('No registered faces found. Please add employee faces first.');
        return;
      }

      // ── Step 3: Try Luxand verify against each registered person ──────
      setStatus('LUXAND_VERIFYING');
      logInfo('Starting Luxand cloud face identification...');

      let matchedTemplate: any = null;
      let matchedEmployee: any = null;
      let bestResponse: any = null;

      for (const template of faceTemplates) {
        // templateData stores the luxand personId/UUID
        const personUuid = template.templateData;

        if (!personUuid || personUuid.startsWith('{')) {
          // Skip if templateData is JSON (old local embedding format)
          logInfo(`Skipping template for employeeId=${template.employeeId} (no Luxand UUID).`, 'warn');
          continue;
        }

        logInfo(`Trying Luxand verify for employeeId=${template.employeeId}, UUID=${personUuid}`);

        try {
          const verifyResponse = await luxandFaceApi.verifyPerson({
            personUuid,
            photoPath,
          });

          const body = verifyResponse.body as any;
          logInfo(`Luxand response for ${personUuid}: ${JSON.stringify(body)}`);

          const isMatch =
            verifyResponse.ok &&
            (body?.status === 'success' ||
              body?.verified === true ||
              body?.result === 'success' ||
              (body?.confidence && body.confidence > 0.7));

          if (isMatch) {
            matchedTemplate = template;
            bestResponse = verifyResponse;
            logInfo(`Match found! employeeId=${template.employeeId}`, 'success');
            break;
          }
        } catch (verifyErr: any) {
          logInfo(`Verify failed for ${personUuid}: ${verifyErr?.message}`, 'warn');
          continue;
        }
      }

      if (!matchedTemplate) {
        logInfo('No face match found across all registered employees.', 'error');
        setStatus('FAILED');
        setErrorDetails('Face not recognized. Please try again or re-register.');
        return;
      }

      // ── Step 4: Load employee details    
      const employee = await terminalRepository.getEmployee(matchedTemplate.employeeId);
      if (!employee || !employee.active) {
        logInfo(`Matched employee ID ${matchedTemplate.employeeId} is inactive.`, 'error');
        setStatus('FAILED');
        setErrorDetails('Matched employee is inactive or not found.');
        return;
      }

      logInfo(`Employee identified: ${employee.name}`, 'success');
      setRawApiResponse(bestResponse);

      const body = bestResponse?.body as any;
      const confidence = body?.confidence ?? body?.score ?? 1.0;

      // ── Step 5: Save attendance ───────────────────────────────────────
      await saveAttendanceAndComplete(
        {
          employeeId: employee.employeeId,
          verificationType: 'FACE',   // ← add this
          score: confidence,
        },
        employee,
        photoPath,
        confidence,
        body,
      );

    } catch (err: any) {
      const msg = err?.message || String(err);
      logInfo(`Verification process crashed: ${msg}`, 'error');
      setStatus('FAILED');
      setErrorDetails(`Verification process crashed: ${msg}`);
    } finally {
      Kiosk.enterKioskMode().catch(() => undefined);
    }
  };

  const saveAttendanceAndComplete = async (
    match: any,
    employee: any,
    photoPath: string,
    confidence: number,
    luxandResponse: any
  ) => {
    try {
      logInfo('Attendance Flow Triggered');
      logInfo(`Queuing local ${attendanceType} attendance event…`);

      const attendanceResult = await attendanceService.createAttendance(
        match,
        attendanceType,
        {
          capturePhotoPath: photoPath,
          //@ts-ignore
          verificationType: 'FACE',
        }
      );

      logInfo(`Attendance saved. Queue ID: ${attendanceResult.queueItem.localId}`, 'success');
      setMatchedEmployee(employee);
      setMatchScore(confidence);
      setStatus('SUCCESS');

      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }).start();

    } catch (saveErr: any) {
      const msg = saveErr?.message || String(saveErr);
      logInfo(`Failed to save attendance record to SQLite: ${msg}`, 'error');
      setStatus('FAILED');
      setErrorDetails(`Failed to save attendance: ${msg}`);
    }
  };

  const handleReset = () => {
    setCapturedPhoto(null);
    setMatchedEmployee(null);
    setMatchScore(0);
    setErrorDetails(null);
    setRawApiResponse(null);
    setLogs([]);
    opacityAnim.setValue(0);
    setStatus('IDLE');
  };

  // Render Camera & Overlay
  const renderCameraSection = () => {
    if (!device) {
      return (
        <View style={styles.fullscreenCenter}>
          <ActivityIndicator size="large" color="#06B6D4" />
          <Text style={styles.statusText}>Initializing Camera Device...</Text>
        </View>
      );
    }

    const translateY = scanLineAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [20, SCREEN_HEIGHT * 0.45 - 20],
    });

    return (
      <View style={styles.cameraFrame}>
        <Camera
          ref={cameraRef}
          style={StyleSheet.absoluteFill}
          device={device}
          isActive={status === 'IDLE' || status === 'CAPTURING'}
          photo={true}
        />

        {/* Biometric Overlay */}
        <View style={styles.overlayContainer}>
          <Text style={styles.overlayTitle}>
            SCAN FACE FOR {attendanceType === 'CHECK_IN' ? 'CHECK-IN' : 'CHECK-OUT'}
          </Text>

          {/* Oval Scanner cutout */}
          <View style={styles.scannerOutlineContainer}>
            <Animated.View
              style={[
                styles.scannerOvalBorder,
                { transform: [{ scale: pulseAnim }] },
                status === 'CAPTURING' && { borderColor: '#EAB308' },
              ]}
            >
              {/* Scan vertical moving line */}
              {(status === 'IDLE' || status === 'CAPTURING') && (
                <Animated.View style={[styles.scanLine, { transform: [{ translateY }] }]} />
              )}
            </Animated.View>
          </View>

          <Text style={styles.overlaySubtitle}>
            {status === 'CAPTURING' ? 'Capturing face photo...' : 'Align your face in the oval'}
          </Text>

          {status === 'IDLE' && (
            <View style={styles.cameraActions}>
              <TouchableOpacity style={styles.btnCapture} onPress={handleCapture}>
                <Text style={styles.btnCaptureText}>Verify My Face</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.btnCancel, { marginTop: 12 }]}
                onPress={() => navigation.goBack()}
              >
                <Text style={styles.btnCancelText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    );
  };

  // Render Loader Status Overlay (identifying, verifying)
  const renderLoaderOverlay = (title: string, subtitle: string) => {
    const translateY = scanLineAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [20, SCREEN_HEIGHT * 0.45 - 20],
    });

    return (
      <View style={styles.loaderBg}>
        <View style={styles.scannerOutlineContainer}>
          <Animated.View style={[styles.scannerOvalBorder, { transform: [{ scale: pulseAnim }] }]}>
            <Animated.View style={[styles.scanLine, { transform: [{ translateY }] }]} />
          </Animated.View>
        </View>
        <ActivityIndicator size="large" color="#06B6D4" style={{ marginTop: 24 }} />
        <Text style={styles.loaderTitle}>{title}</Text>
        <Text style={styles.loaderSubtitle}>{subtitle}</Text>
      </View>
    );
  };

  // Render Result Screens
  const renderSuccessResult = () => {
    return (
      <Animated.ScrollView
        style={[styles.resultScroll, { opacity: opacityAnim }]}
        contentContainerStyle={styles.resultContainer}
      >
        <View style={[styles.resultBadge, styles.successBadge]}>
          <Text style={styles.checkmarkIcon}>✓</Text>
        </View>

        <Text style={styles.successHeading}>VERIFIED SUCCESSFULLY</Text>
        <Text style={styles.attendanceMsg}>
          {attendanceType === 'CHECK_IN' ? 'Check-In recorded successfully!' : 'Check-Out recorded successfully!'}
        </Text>

        <View style={styles.infoCard}>
          <Text style={styles.infoLabel}>Employee Name</Text>
          <Text style={styles.infoVal}>{matchedEmployee?.name || 'N/A'}</Text>

          <Text style={styles.infoLabel}>Department / Designation</Text>
          <Text style={styles.infoVal}>
            {matchedEmployee?.department || 'General'} / {matchedEmployee?.designation || 'Staff'}
          </Text>

          <Text style={styles.infoLabel}>Luxand Confidence Score</Text>
          <Text style={styles.infoVal}>{(matchScore * 100).toFixed(1)}%</Text>
        </View>

        {/* {renderLogsAndDebugPanel()} */}

        <View style={styles.resultActions}>
          <TerminalButton label="Scan Another Face" onPress={handleReset} />
          <TerminalButton
            label="Back to Dashboard"
            onPress={() => navigation.goBack()}
            variant="secondary"
          />
        </View>
      </Animated.ScrollView>
    );
  };

  const renderFailedResult = () => {
    return (
      <ScrollView style={styles.resultScroll} contentContainerStyle={styles.resultContainer}>
        <View style={[styles.resultBadge, styles.failedBadge]}>
          <Text style={styles.failedIcon}>✕</Text>
        </View>

        <Text style={styles.failedHeading}>FACE NOT MATCHED</Text>
        <Text style={styles.failedMsg}>{errorDetails || 'Luxand cloud verification was rejected.'}</Text>

        {/* {renderLogsAndDebugPanel()} */}

        <View style={styles.resultActions}>
          <TerminalButton label="Try Again" onPress={handleReset} />
          <TerminalButton
            label="Back to Dashboard"
            onPress={() => navigation.goBack()}
            variant="secondary"
          />
        </View>
      </ScrollView>
    );
  };

  // const renderLogsAndDebugPanel = () => {
  //   return (
  //     <View style={styles.debugPanel}>
  //       <Text style={styles.debugTitle}>Verification Process Console Logs</Text>
  //       <ScrollView style={styles.debugLogsBox} nestedScrollEnabled={true}>
  //         {logs.map((log, i) => (
  //           <Text key={i} style={styles.debugLogText}>
  //             {log}
  //           </Text>
  //         ))}
  //       </ScrollView>

  //       {rawApiResponse && (
  //         <>
  //           <Text style={[styles.debugTitle, { marginTop: 12 }]}>Raw Luxand API Response</Text>
  //           <ScrollView style={styles.debugJsonBox} nestedScrollEnabled={true}>
  //             <Text style={styles.debugJsonText}>{JSON.stringify(rawApiResponse, null, 2)}</Text>
  //           </ScrollView>
  //         </>
  //       )}
  //     </View>
  //   );
  // };

  return (
    <TerminalLayout
      title={`Biometric Face Scan: ${attendanceType === 'CHECK_IN' ? 'Check-In' : 'Check-Out'}`}
      subtitle="Local SQL database lookup and Luxand verify API matching."
    >
      <View style={styles.mainWrapper}>
        {status === 'PERMISSION_CHECK' && (
          <View style={styles.fullscreenCenter}>
            <ActivityIndicator size="large" color="#06B6D4" />
            <Text style={styles.statusText}>Checking permissions...</Text>
          </View>
        )}

        {(status === 'IDLE' || status === 'CAPTURING') && renderCameraSection()}

        {status === 'LOCAL_MATCHING' &&
          renderLoaderOverlay('Local Identification', 'Matching face templates in SQLite...')}

        {status === 'LUXAND_VERIFYING' &&
          renderLoaderOverlay('Luxand Cloud Verification', 'Verifying face profile in Luxand Cloud...')}

        {status === 'SUCCESS' && renderSuccessResult()}

        {status === 'FAILED' && renderFailedResult()}
      </View>
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  mainWrapper: {
    flex: 1,
    backgroundColor: '#140824',
  },
  fullscreenCenter: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  statusText: {
    color: '#94A3B8',
    fontSize: 16,
    fontWeight: '600',
  },
  cameraFrame: {
    flex: 1,
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  overlayContainer: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(20, 8, 36, 0.45)',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 24,
  },
  overlayTitle: {
    color: '#45CAFF',
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    textShadowColor: 'rgba(69, 202, 255, 0.5)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 8,
  },
  scannerOutlineContainer: {
    width: SCREEN_WIDTH * 0.7,
    height: SCREEN_HEIGHT * 0.45,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scannerOvalBorder: {
    width: SCREEN_WIDTH * 0.65,
    height: SCREEN_HEIGHT * 0.42,
    borderRadius: SCREEN_WIDTH * 0.325,
    borderWidth: 3.5,
    borderColor: '#45CAFF',
    overflow: 'hidden',
    backgroundColor: 'transparent',
    alignItems: 'center',
    shadowColor: '#45CAFF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.85,
    shadowRadius: 15,
  },
  scanLine: {
    width: '100%',
    height: 6,
    backgroundColor: '#FF1B6B',
    shadowColor: '#FF1B6B',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.95,
    shadowRadius: 10,
    position: 'absolute',
  },
  overlaySubtitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    textShadowColor: 'rgba(0, 0, 0, 0.75)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  cameraActions: {
    width: '100%',
    paddingHorizontal: 24,
    gap: 8,
  },
  btnCapture: {
    width: '100%',
    height: 52,
    borderRadius: 14,
    backgroundColor: '#FF1B6B',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: 'rgb(255, 27, 107)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  btnCaptureText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  btnCancel: {
    width: '100%',
    height: 50,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  btnCancelText: {
    color: '#E2E8F0',
    fontSize: 15,
    fontWeight: '700',
  },
  loaderBg: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(20, 8, 36, 0.85)',
  },
  loaderTitle: {
    color: '#FF1B6B',
    fontSize: 20,
    fontWeight: '900',
    marginTop: 24,
    textAlign: 'center',
    letterSpacing: 1,
    textShadowColor: 'rgba(255, 27, 107, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  loaderSubtitle: {
    color: '#94A3B8',
    fontSize: 14,
    marginTop: 8,
    textAlign: 'center',
  },
  resultScroll: {
    flex: 1,
    padding: 16,
  },
  resultContainer: {
    alignItems: 'center',
    paddingBottom: 48,
    gap: 20,
  },
  resultBadge: {
    width: 88,
    height: 88,
    borderRadius: 44,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  successBadge: {
    backgroundColor: '#34D399',
    shadowColor: '#34D399',
  },
  failedBadge: {
    backgroundColor: '#EF4444',
    shadowColor: '#EF4444',
  },
  checkmarkIcon: {
    color: '#FFFFFF',
    fontSize: 44,
    fontWeight: '900',
  },
  failedIcon: {
    color: '#FFFFFF',
    fontSize: 36,
    fontWeight: '900',
  },
  successHeading: {
    color: '#34D399',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  failedHeading: {
    color: '#EF4444',
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: 1,
    textAlign: 'center',
  },
  attendanceMsg: {
    color: '#D1FAE5',
    fontSize: 14,
    textAlign: 'center',
    marginTop: -8,
  },
  failedMsg: {
    color: '#FEE2E2',
    fontSize: 14,
    textAlign: 'center',
    marginTop: -8,
    lineHeight: 18,
  },
  infoCard: {
    width: '100%',
    backgroundColor: 'rgba(25, 12, 50, 0.45)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 20,
    padding: 20,
    gap: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  infoLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  infoVal: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 8,
  },
  resultActions: {
    width: '100%',
    gap: 10,
    marginTop: 8,
  },
  debugPanel: {
    width: '100%',
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    backgroundColor: '#070314',
    padding: 16,
    gap: 10,
  },
  debugTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  debugLogsBox: {
    height: 120,
    backgroundColor: '#02000B',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  debugLogText: {
    color: '#BAE6FD',
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 15,
  },
  debugJsonBox: {
    height: 150,
    backgroundColor: '#02000B',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  debugJsonText: {
    color: '#FEF08A',
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 15,
  },
});
