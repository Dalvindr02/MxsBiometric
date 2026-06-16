import React from 'react';
import {
  Alert,
  Animated,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { FaceScanResultPanel } from '../../components/FaceScanResultPanel';
import { StatusPill } from '../../components/StatusPill';
import { TerminalButton } from '../../components/TerminalButton';
import { TerminalLayout } from '../../components/TerminalLayout';
import { terminalRepository } from '../../database/terminalRepository';
import { RootStackParamList } from '../../navigation/types';
import type { FaceScanDisplay } from '../../types/domain';
import { attendanceService } from './attendanceService';
import {
  setLastFaceScanDisplay,
  setScanning,
  setScanStatusMessage,
  setAttendanceError,
} from '../../store/attendanceSlice';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { Kiosk } from '../../native/Kiosk';
import { ensureCameraPermission } from '../../utils/cameraPermission';
import { faceScanLogger } from '../../utils/faceScanLogger';
import { FaceRecognition } from '../../native/FaceRecognition';
import {
  buildAttendanceSuccessDisplay,
  buildFaceMatchDisplay,
  buildFaceNotRecognizedDisplay,
  buildFaceScanFailedDisplay,
} from '../../utils/faceScanDisplay';
import { TimeoutError, withTimeout } from '../../utils/withTimeout';
import { AppButtonGradient } from '../../components/AppGradient';
import { LOGO } from '../../components/Images';

type Props = NativeStackScreenProps<RootStackParamList, 'AttendanceIdle'>;

type ScanPhase = 'idle' | 'working' | 'done';

export const AttendanceIdleScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const { scanning } = useAppSelector(state => state.attendance);
  const [phase, setPhase] = React.useState<ScanPhase>('idle');
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [scanResult, setScanResult] = React.useState<FaceScanDisplay | null>(
    null,
  );
  const [hasFaceProfiles, setHasFaceProfiles] = React.useState<boolean | null>(
    null,
  );
  const [showDebug, setShowDebug] = React.useState(false);
  const [latestLuxandDebug, setLatestLuxandDebug] = React.useState<{
    luxandResponse: unknown;
    sqliteSaveResponse: unknown;
    storedSqliteData: unknown;
  } | null>(null);

  // Animated scale values for Check In / Check Out cards
  const checkInScale = React.useRef(new Animated.Value(1)).current;
  const checkOutScale = React.useRef(new Animated.Value(1)).current;

  const refreshLatestLuxandDebug = async () => {
    try {
      const debugJson = await terminalRepository.getMetadata(
        'latest_luxand_debug_json',
      );
      if (debugJson) {
        const parsed = JSON.parse(debugJson);
        setLatestLuxandDebug({
          sqliteSaveResponse: parsed.sqliteSaveResponse ?? null,
          storedSqliteData: parsed.storedSqliteData ?? null,
          luxandResponse: parsed.luxandResponse ?? parsed,
        });
        return;
      }

      const latest = await terminalRepository.getLatestLuxandFaceRegistration();
      if (!latest) {
        setLatestLuxandDebug(null);
        return;
      }
      setLatestLuxandDebug({
        sqliteSaveResponse: null,
        storedSqliteData: latest,
        luxandResponse: JSON.parse(latest.apiResponseJson),
      });
    } catch (error) {
      setLatestLuxandDebug({
        sqliteSaveResponse: null,
        storedSqliteData: null,
        luxandResponse:
          error instanceof Error
            ? error.message
            : 'Unable to load Luxand debug data.',
      });
    }
  };

  const refreshFaceProfileStatus = async () => {
    try {
      const profiles = await terminalRepository.listFaceProfiles();
      setHasFaceProfiles(profiles.length > 0);
    } catch {
      setHasFaceProfiles(false);
    }
  };

  React.useEffect(() => {
    Kiosk.enterKioskMode().catch(() => undefined);
    ensureCameraPermission().catch(() => undefined);
    refreshFaceProfileStatus();
    refreshLatestLuxandDebug();
  }, []);

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      refreshFaceProfileStatus();
      refreshLatestLuxandDebug();
    });
    return unsubscribe;
  }, [navigation]);

  const showResult = (display: FaceScanDisplay) => {
    setScanResult(display);
    setPhase('done');
    dispatch(setLastFaceScanDisplay(display));
    dispatch(setScanning(false));
    dispatch(setScanStatusMessage(null));
    setStatusMessage(null);
  };

  const clearResult = () => {
    setPhase('idle');
    setScanResult(null);
    dispatch(setLastFaceScanDisplay(null));
    dispatch(setScanStatusMessage(null));
  };

  const identifyFingerprint = async (attendanceType: 'CHECK_IN' | 'CHECK_OUT') => {
    setPhase('working');
    setStatusMessage('Scanning fingerprint...');
    try {
      const match = await attendanceService.identifyByFingerprint();
      if (!match) {
        dispatch(setAttendanceError('Fingerprint not recognized.'));
        showResult(
          buildFaceScanFailedDisplay('Fingerprint scan failed', [
            { label: 'Result', value: 'ERROR' },
            { label: 'Error', value: 'Fingerprint not recognized.' },
          ]),
        );
        return;
      }
      const saved = await attendanceService.createAttendance(
        match,
        attendanceType,
      );
      showResult(
        buildAttendanceSuccessDisplay(
          match,
          saved.employee,
          attendanceType,
          saved.queueItem.attendanceTime,
          saved.queueItem.localId,
          saved.queueItem.photoPath,
          0,
          '',
        ),
      );
    } catch (err) {
      showResult(
        buildFaceScanFailedDisplay('Fingerprint scan failed', [
          { label: 'Result', value: 'ERROR' },
          {
            label: 'Error',
            value:
              err instanceof Error ? err.message : 'Fingerprint scan failed.',
          },
        ]),
      );
    }
  };

  // Animated press handler for Check In / Check Out cards
  const triggerCardPress = (type: 'CHECK_IN' | 'CHECK_OUT') => {
    const animatedVal = type === 'CHECK_IN' ? checkInScale : checkOutScale;
    Animated.sequence([
      Animated.timing(animatedVal, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(animatedVal, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start(() => {
      if (hasFaceProfiles === false) {
        Alert.alert('No Face Profiles', 'Please go to Admin Mode and register employee faces first.');
        return;
      }
      navigation.navigate('ScanFaceVerification', { attendanceType: type });
    });
  };

  const isWorking = phase === 'working' || scanning;

  return (
    <TerminalLayout title="MXSBiometric" subtitle="Smart  Attendance System">
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Hero Section */}
        <View style={styles.heroContainer}>
          <View style={styles.logoOuterGlow}>
            <View style={styles.logoContainer}>
              <Image source={LOGO} style={{ width: 50, height: 50 }} />
            </View>
          </View>
          {/* <Text style={styles.heroTitle}>MXSBiometric</Text>
          <Text style={styles.heroSubtitle}>Face Recognition Attendance System</Text> */}
        </View>

        {/* State Pills */}
        <View style={styles.statusRow}>

          {isWorking ? <StatusPill label="Working..." tone="neutral" /> : null}
          {phase === 'done' && scanResult?.status === 'SUCCESS' ? (
            <StatusPill label="Success" tone="ok" />
          ) : null}
          {phase === 'done' && scanResult?.status === 'FAILED' ? (
            <StatusPill label="Failed" tone="error" />
          ) : null}
        </View>

        {isWorking && statusMessage ? (
          <View style={styles.statusBanner}>
            <Text style={styles.statusBannerText}>{statusMessage}</Text>
          </View>
        ) : null}

        {/* Scan Results Panel */}
        {phase === 'done' && scanResult ? (
          <View style={styles.resultOuterBox}>
            <FaceScanResultPanel result={scanResult} />
            <TouchableOpacity style={styles.clearBtn} onPress={clearResult}>
              <Text style={styles.clearBtnText}>Dismiss Result</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* Large Action Cards Side-by-Side */
          <View style={styles.cardsRow}>
            {/* Check-In Card */}
            <Animated.View style={[{ transform: [{ scale: checkInScale }] }, styles.cardWrapper]}>
              <TouchableOpacity
                activeOpacity={0.9}
                style={[styles.actionCard, styles.checkInCard]}
                onPress={() => triggerCardPress('CHECK_IN')}
                disabled={isWorking}
              >
                <View style={[styles.cardGlow, { shadowColor: 'rgb(255, 27, 107)' }]} />
                <View style={styles.cardHeaderIconContainer}>
                  <Text style={styles.cardHeaderIcon}>⚡</Text>
                </View>
                <Text style={styles.cardTitle}>CHECK IN</Text>
                <Text style={styles.cardDesc}>Tap to capture face and check-in</Text>
              </TouchableOpacity>
            </Animated.View>

            {/* Check-Out Card */}
            <Animated.View style={[{ transform: [{ scale: checkOutScale }] }, styles.cardWrapper]}>
              <TouchableOpacity
                activeOpacity={0.9}
                style={[styles.actionCard, styles.checkOutCard]}
                onPress={() => triggerCardPress('CHECK_OUT')}
                disabled={isWorking}
              >
                <View style={[styles.cardGlow, { shadowColor: 'rgb(69, 202, 255)' }]} />
                <View style={styles.cardHeaderIconContainer}>
                  <Text style={styles.cardHeaderIcon}>🚪</Text>
                </View>
                <Text style={styles.cardTitle}>CHECK OUT</Text>
                <Text style={styles.cardDesc}>Tap to capture face and check-out</Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        )}

        {/* No face profiles notification */}
        {hasFaceProfiles === false ? (
          <View style={styles.warningPanel}>
            <Text style={styles.warningTitle}>⚠️ No Registered Employees Found</Text>
            <Text style={styles.warningText}>
              You must register at least one employee details and face profile in the Admin dashboard before check-in/out becomes available.
            </Text>
            <TerminalButton
              label="Go to Admin Panel"
              onPress={() => navigation.navigate('AdminLogin')}
              variant="primary"
            />
          </View>
        ) : null}

        {/* Fingerprint / Secondary Actions */}
        {/* <View style={styles.secondarySection}>
          <Text style={styles.sectionTitle}>Alternative Verification</Text>
          <View style={styles.fingerprintRow}>
            <TouchableOpacity
              style={[styles.altBtn, isWorking && styles.altBtnDisabled]}
              disabled={isWorking}
              onPress={() => identifyFingerprint('CHECK_IN')}
            >
              <Text style={styles.altBtnText}>👆 Fingerprint In</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.altBtn, isWorking && styles.altBtnDisabled]}
              disabled={isWorking}
              onPress={() => identifyFingerprint('CHECK_OUT')}
            >
              <Text style={styles.altBtnText}>👆 Fingerprint Out</Text>
            </TouchableOpacity>
          </View>
        </View> */}

        {/* Admin Access & Sync Bottom Section */}
        <View style={styles.bottomSection}>
          <TouchableOpacity
            style={styles.adminBar}
            onPress={() => navigation.navigate('AdminLogin')}
            disabled={isWorking}
          >
            <Text style={styles.adminBarText}>🔒 Admin Control Panel</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.syncBar}
            onPress={() => navigation.navigate('SyncStatus')}
            disabled={isWorking}
          >
            <Text style={styles.syncBarText}>🔄 Local Database Status & Sync</Text>
          </TouchableOpacity>
        </View>

        {/* Collapsible developer logs */}

      </ScrollView>
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 32,
    gap: 16,
  },
  heroContainer: {
    alignItems: 'center',
    marginVertical: 12,
  },
  logoOuterGlow: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: 'rgba(255, 27, 107, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgb(255, 27, 107)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 15,
    marginBottom: 12,
  },
  logoContainer: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#1E1B4B',
    borderWidth: 2,
    borderColor: '#FF1B6B',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  logoRadarRing: {
    position: 'absolute',
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 1.5,
    borderColor: '#45CAFF',
    opacity: 0.5,
  },
  logoIcon: {
    fontSize: 34,
  },
  heroTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 1,
  },
  heroSubtitle: {
    color: '#94A3B8',
    fontSize: 14,
    marginTop: 4,
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
    marginBottom: 8,
  },
  statusBanner: {
    backgroundColor: 'rgba(69, 202, 255, 0.15)',
    borderColor: '#45CAFF',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
  },
  statusBannerText: {
    color: '#E0F2FE',
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },
  resultOuterBox: {
    backgroundColor: 'rgba(30, 27, 75, 0.4)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  clearBtn: {
    backgroundColor: '#1E293B',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#334155',
    paddingVertical: 12,
    alignItems: 'center',
  },
  clearBtnText: {
    color: '#CBD5E1',
    fontWeight: '700',
    fontSize: 14,
  },
  cardsRow: {
    flexDirection: 'row',
    gap: 16,
    marginVertical: 8,
  },
  cardWrapper: {
    flex: 1,
  },
  actionCard: {
    minHeight: 180,
    borderRadius: 20,
    padding: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    position: 'relative',
    overflow: 'hidden',
    backgroundColor: 'rgba(25, 12, 50, 0.55)',
  },
  cardGlow: {
    ...(StyleSheet.absoluteFill as object),
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
  },
  checkInCard: {
    borderColor: 'rgba(255, 27, 107, 0.5)',
  },
  checkOutCard: {
    borderColor: 'rgba(69, 202, 255, 0.5)',
  },
  cardHeaderIconContainer: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  cardHeaderIcon: {
    fontSize: 20,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  cardDesc: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 16,
  },
  warningPanel: {
    backgroundColor: 'rgba(234, 179, 8, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(234, 179, 8, 0.4)',
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  warningTitle: {
    color: '#FEF08A',
    fontSize: 16,
    fontWeight: '800',
  },
  warningText: {
    color: '#E2E8F0',
    fontSize: 13,
    lineHeight: 18,
  },
  secondarySection: {
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  sectionTitle: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 12,
    textAlign: 'center',
  },
  fingerprintRow: {
    flexDirection: 'row',
    gap: 12,
  },
  altBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  altBtnDisabled: {
    opacity: 0.4,
  },
  altBtnText: {
    color: '#E2E8F0',
    fontWeight: '700',
    fontSize: 13,
  },
  bottomSection: {
    gap: 10,
    marginTop: 8,
  },
  adminBar: {
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 27, 107, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 27, 107, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgb(255, 27, 107)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    marginTop: '8%'
  },
  adminBarText: {
    color: '#FF1B6B',
    fontWeight: '800',
    fontSize: 14,
    letterSpacing: 0.5,
  },
  syncBar: {
    height: 52,
    borderRadius: 14,
    backgroundColor: 'rgba(69, 202, 255, 0.08)',
    borderWidth: 1.5,
    borderColor: 'rgba(69, 202, 255, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgb(69, 202, 255)',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    marginTop: '11%'
  },
  syncBarText: {
    color: '#45CAFF',
    fontWeight: '800',
    fontSize: 14,
    letterSpacing: 0.5,
  },
  developerSection: {
    marginTop: 8,
  },
  devHeader: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  devHeaderText: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '700',
  },
  debugPanel: {
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: '#070314',
    padding: 12,
    gap: 8,
    marginTop: 8,
  },
  debugTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    marginBottom: 4,
  },
  debugLabel: {
    color: '#45CAFF',
    fontSize: 11,
    fontWeight: '800',
    marginTop: 4,
  },
  debugJsonBox: {
    height: 120,
    borderRadius: 8,
    backgroundColor: '#02000B',
    padding: 8,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  debugJsonText: {
    color: '#FEF08A',
    fontFamily: 'monospace',
    fontSize: 11,
    lineHeight: 14,
  },
});

