import React from 'react';
import { StyleSheet, Text, View, ScrollView } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusPill } from '../../components/StatusPill';
import { TerminalButton } from '../../components/TerminalButton';
import { TerminalLayout } from '../../components/TerminalLayout';
import { DeviceAdmin } from '../../native/DeviceAdmin';
import { Kiosk } from '../../native/Kiosk';
import { RootStackParamList } from '../../navigation/types';
import { useAppSelector } from '../../store/hooks';
import { terminalRepository } from '../../database/terminalRepository';
import { Camera } from 'react-native-vision-camera';

type Props = NativeStackScreenProps<RootStackParamList, 'DeviceSettings'>;

export const DeviceSettingsScreen = ({ navigation }: Props) => {
  const deviceId = useAppSelector(state => state.device.deviceId);
  const [deviceOwner, setDeviceOwner] = React.useState<boolean | null>(null);
  const [kioskActive, setKioskActive] = React.useState<boolean | null>(null);
  const [dbStatus, setDbStatus] = React.useState<'Connected' | 'Error'>('Connected');
  const [cameraPermission, setCameraPermission] = React.useState<'Granted' | 'Denied'>('Denied');

  const checkStatus = React.useCallback(async () => {
    // 1. Device Owner & Kiosk
    DeviceAdmin.isDeviceOwner().then(setDeviceOwner).catch(() => setDeviceOwner(false));
    Kiosk.isInKioskMode().then(setKioskActive).catch(() => setKioskActive(false));
    
    // 2. Database Status
    try {
      await terminalRepository.getMetadata('device_registered');
      setDbStatus('Connected');
    } catch {
      setDbStatus('Error');
    }

    // 3. Camera Permission
    const perm = Camera.getCameraPermissionStatus();
    setCameraPermission(perm === 'granted' ? 'Granted' : 'Denied');
  }, []);

  React.useEffect(() => {
    checkStatus();
  }, [checkStatus]);

  return (
    <TerminalLayout 
      title="Settings" 
      subtitle="Device configuration settings and local hardware status details."
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Settings Grid of Cards */}
        <View style={styles.grid}>
          {/* Card 1: Kiosk Status */}
          <View style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardIcon}>📱</Text>
              <Text style={styles.cardTitle}>Kiosk Status</Text>
            </View>
            <View style={styles.statusRow}>
              <StatusPill 
                label={kioskActive ? 'Active' : 'Inactive'} 
                tone={kioskActive ? 'ok' : 'warn'} 
              />
              <StatusPill 
                label={deviceOwner ? 'Device Owner' : 'Normal User'} 
                tone={deviceOwner ? 'ok' : 'neutral'} 
              />
            </View>
            <Text style={styles.cardDesc}>
              Lock down hardware buttons and prevent user from exiting.
            </Text>
            {!kioskActive && (
              <View style={styles.actionBtnWrapper}>
                <TerminalButton
                  label="Lock Device Kiosk"
                  onPress={() => Kiosk.enterKioskMode().then(checkStatus)}
                  variant="primary"
                />
              </View>
            )}
          </View>

          {/* Card 2: Database Status */}
          <View style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardIcon}>💾</Text>
              <Text style={styles.cardTitle}>Database Status</Text>
            </View>
            <View style={styles.statusRow}>
              <StatusPill 
                label={dbStatus === 'Connected' ? 'SQLite Connected' : 'Error'} 
                tone={dbStatus === 'Connected' ? 'ok' : 'error'} 
              />
            </View>
            <Text style={styles.cardDesc}>
              Offline-first storage status. Storing local logs and face templates.
            </Text>
          </View>

          {/* Card 3: Camera Status */}
          <View style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardIcon}>📷</Text>
              <Text style={styles.cardTitle}>Camera Status</Text>
            </View>
            <View style={styles.statusRow}>
              <StatusPill 
                label={cameraPermission === 'Granted' ? 'Front Camera Ready' : 'Permission Denied'} 
                tone={cameraPermission === 'Granted' ? 'ok' : 'error'} 
              />
            </View>
            <Text style={styles.cardDesc}>
              Required for front-camera biometric identification scanning.
            </Text>
          </View>

          {/* Card 4: Luxand Status */}
          <View style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardIcon}>☁️</Text>
              <Text style={styles.cardTitle}>Luxand Status</Text>
            </View>
            <View style={styles.statusRow}>
              <StatusPill label="API Integration Active" tone="ok" />
            </View>
            <Text style={styles.cardDesc}>
              Connected endpoint: api.luxand.cloud for enrolling and verifying profiles.
            </Text>
          </View>

          {/* Card 5: App Version */}
          <View style={styles.glassCard}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardIcon}>ℹ️</Text>
              <Text style={styles.cardTitle}>App Version</Text>
            </View>
            <View style={styles.statusRow}>
              <StatusPill label="v0.0.1-Beta" tone="neutral" />
              <StatusPill label={`ID: ${deviceId ?? 'None'}`} tone="neutral" />
            </View>
            <Text style={styles.cardDesc}>
              MXSBiometric Terminal client release version.
            </Text>
          </View>
        </View>

        {/* Footer Actions */}
        <View style={styles.footer}>
          <TerminalButton label="Refresh Hardware Status" onPress={checkStatus} variant="primary" />
          <TerminalButton
            label="Back to Dashboard"
            onPress={() => navigation.goBack()}
            variant="secondary"
          />
        </View>
      </ScrollView>
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
    gap: 20,
  },
  grid: {
    gap: 16,
  },
  glassCard: {
    backgroundColor: 'rgba(25, 12, 50, 0.45)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cardIcon: {
    fontSize: 20,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  statusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardDesc: {
    color: '#94A3B8',
    fontSize: 12,
    lineHeight: 16,
  },
  actionBtnWrapper: {
    marginTop: 4,
  },
  footer: {
    gap: 10,
    marginTop: 8,
  },
});

