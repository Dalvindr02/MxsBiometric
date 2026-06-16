import React from 'react';
import {
  Alert,
  Animated,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { TerminalButton } from '../../components/TerminalButton';
import { TerminalLayout } from '../../components/TerminalLayout';
import { terminalRepository } from '../../database/terminalRepository';
import { RootStackParamList } from '../../navigation/types';
import type { Employee, EmployeeFace } from '../../types/domain';
import { lockAdmin } from '../../store/deviceSlice';
import { useAppDispatch } from '../../store/hooks';

type Props = NativeStackScreenProps<
  RootStackParamList,
  'EmployeeFaceManagement'
>;

export const EnrollmentDashboardScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const [employees, setEmployees] = React.useState<Employee[]>([]);
  const [localFaceCount, setLocalFaceCount] = React.useState<number | null>(null);
  const [faceProfilesByEmployeeId, setFaceProfilesByEmployeeId] = React.useState<Record<number, EmployeeFace>>({});
  const [busy, setBusy] = React.useState(false);

  // Manual employee modal state
  const [showAddEmployeeModal, setShowAddEmployeeModal] = React.useState(false);
  const [formName, setFormName] = React.useState('');
  const [formCode, setFormCode] = React.useState('');
  const [formDept, setFormDept] = React.useState('');
  const [formDesig, setFormDesig] = React.useState('');

  // Spring scale animations for grid cards
  const addEmpScale = React.useRef(new Animated.Value(1)).current;
  const listScale = React.useRef(new Animated.Value(1)).current;
  const recordsScale = React.useRef(new Animated.Value(1)).current;
  const databaseScale = React.useRef(new Animated.Value(1)).current;
  const settingsScale = React.useRef(new Animated.Value(1)).current;
  const reportsScale = React.useRef(new Animated.Value(1)).current;

  const refreshEmployees = async () => {
    try {
      const activeEmployees = await terminalRepository.listActiveEmployees();
      setEmployees(activeEmployees);
    } catch {
      setEmployees([]);
    }
  };

  const refreshLocalFaceProfiles = async () => {
    try {
      const faces = await terminalRepository.listEmployeeFaces();
      setLocalFaceCount(faces.length);
      setFaceProfilesByEmployeeId(
        faces.reduce<Record<number, EmployeeFace>>((acc, profile) => {
          acc[profile.employeeId] = profile;
          return acc;
        }, {}),
      );
    } catch {
      setLocalFaceCount(0);
      setFaceProfilesByEmployeeId({});
    }
  };



  React.useEffect(() => {
    const unsubscribe = navigation.addListener('focus', () => {
      refreshEmployees();
      refreshLocalFaceProfiles();
    });
    refreshEmployees();
    refreshLocalFaceProfiles();
    return unsubscribe;
  }, [navigation]);

  useFocusEffect(
    React.useCallback(() => {
      refreshEmployees();
      refreshLocalFaceProfiles();
    }, []),
  );

  const exit = () => {
    dispatch(lockAdmin());
    navigation.replace('AttendanceIdle');
  };

  const resetForm = () => {
    setFormName('');
    setFormCode('');
    setFormDept('');
    setFormDesig('');
  };

  const handleAddEmployee = async () => {
    if (!formName.trim() || !formCode.trim()) {
      return;
    }

    setBusy(true);
    try {
      const existing = employees.find(
        e => e.employeeCode.toUpperCase() === formCode.trim().toUpperCase()
      );
      if (existing) {
        Alert.alert('Error', 'An employee with this code already exists.');
        setBusy(false);
        return;
      }

      const employeeId = Math.floor(Math.random() * 9000000) + 1000000;
      const newEmployee: Employee = {
        employeeId,
        employeeCode: formCode.trim().toUpperCase(),
        name: formName.trim(),
        department: formDept.trim() || null,
        designation: formDesig.trim() || null,
        active: true,
        lastUpdated: new Date().toISOString(),
      };

      await terminalRepository.upsertEmployees([newEmployee]);
      Alert.alert('Success', `${formName.trim()} created successfully!`);

      resetForm();
      setShowAddEmployeeModal(false);
      await refreshEmployees();
    } catch {
      Alert.alert('Error', 'Failed to add employee to local database.');
    } finally {
      setBusy(false);
    }
  };

  const triggerCardAnimation = (anim: Animated.Value, callback: () => void) => {
    Animated.sequence([
      Animated.timing(anim, { toValue: 0.95, duration: 80, useNativeDriver: true }),
      Animated.timing(anim, { toValue: 1, duration: 120, useNativeDriver: true }),
    ]).start(callback);
  };

  return (
    <TerminalLayout
      title="Admin Dashboard"
      subtitle="Administrative tools for local employee biometric management."
    >
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Statistics Banner */}
        <View style={styles.statsContainer}>
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{employees.length}</Text>
            <Text style={styles.statLabel}>Total Employees</Text>
          </View>
          <View style={styles.statBoxDivider} />
          <View style={styles.statBox}>
            <Text style={styles.statVal}>{localFaceCount ?? '--'}</Text>
            <Text style={styles.statLabel}>Face Profiles</Text>
          </View>
        </View>

        {/* Dashboard Grid Layout (2 columns) */}
        <View style={styles.gridContainer}>
          {/* Card 1: Add Employee */}
          <Animated.View style={[{ transform: [{ scale: addEmpScale }] }, styles.gridCell]}>
            <TouchableOpacity
              activeOpacity={0.9}
              style={[styles.dashboardCard, styles.cardPinkBorder]}
              onPress={() => triggerCardAnimation(addEmpScale, () => setShowAddEmployeeModal(true))}
            >
              <Text style={styles.cardIcon}>➕</Text>
              <Text style={styles.cardTitle}>Add Employee</Text>
              <Text style={styles.cardDesc}>Register new employee profile</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Card 2: Employee List */}
          <Animated.View style={[{ transform: [{ scale: listScale }] }, styles.gridCell]}>
            <TouchableOpacity
              activeOpacity={0.9}
              style={[styles.dashboardCard, styles.cardCyanBorder]}
              onPress={() => triggerCardAnimation(listScale, () => navigation.navigate('EmployeeList'))}
            >
              <Text style={styles.cardIcon}>📋</Text>
              <Text style={styles.cardTitle}>Employee List</Text>
              <Text style={styles.cardDesc}>Manage employees & biometric details</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Card 3: Attendance Records */}
          <Animated.View style={[{ transform: [{ scale: recordsScale }] }, styles.gridCell]}>
            <TouchableOpacity
              activeOpacity={0.9}
              style={[styles.dashboardCard, styles.cardCyanBorder]}
              onPress={() => triggerCardAnimation(recordsScale, () => navigation.navigate('AttendanceRecords'))}
            >
              <Text style={styles.cardIcon}>⏱️</Text>
              <Text style={styles.cardTitle}>Attendance Logs</Text>
              <Text style={styles.cardDesc}>View local check-in & check-out history</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Card 4: Database Status */}
          <Animated.View style={[{ transform: [{ scale: databaseScale }] }, styles.gridCell]}>
            <TouchableOpacity
              activeOpacity={0.9}
              style={[styles.dashboardCard, styles.cardPinkBorder]}
              onPress={() => triggerCardAnimation(databaseScale, () => {
                Alert.alert(
                  'Database Audit',
                  `Local SQLite tables status:\n- employees: ${employees.length} records\n- face_profiles: ${localFaceCount} profiles\n- SQLite DB path: mxs_biometric.db`
                );
              })}
            >
              <Text style={styles.cardIcon}>💾</Text>
              <Text style={styles.cardTitle}>Database Audit</Text>
              <Text style={styles.cardDesc}>SQLite stats & profiles validation</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Card 5: Settings */}
          <Animated.View style={[{ transform: [{ scale: settingsScale }] }, styles.gridCell]}>
            <TouchableOpacity
              activeOpacity={0.9}
              style={[styles.dashboardCard, styles.cardPinkBorder]}
              onPress={() => triggerCardAnimation(settingsScale, () => navigation.navigate('DeviceSettings'))}
            >
              <Text style={styles.cardIcon}>⚙️</Text>
              <Text style={styles.cardTitle}>Settings</Text>
              <Text style={styles.cardDesc}>Kiosk mode & camera owners settings</Text>
            </TouchableOpacity>
          </Animated.View>

          {/* Card 6: Reports & Sync */}
          <Animated.View style={[{ transform: [{ scale: reportsScale }] }, styles.gridCell]}>
            <TouchableOpacity
              activeOpacity={0.9}
              style={[styles.dashboardCard, styles.cardCyanBorder]}
              onPress={() => triggerCardAnimation(reportsScale, () => navigation.navigate('SyncStatus'))}
            >
              <Text style={styles.cardIcon}>🔄</Text>
              <Text style={styles.cardTitle}>Reports / Sync</Text>
              <Text style={styles.cardDesc}>Incremental server cloud synchronization</Text>
            </TouchableOpacity>
          </Animated.View>
        </View>

        {/* Exit Button */}
        <View style={styles.exitContainer}>
          <TerminalButton label="Exit Admin Mode" onPress={exit} variant="danger" />
        </View>
      </ScrollView>

      {/* Manual Add Employee Modal */}
      <Modal
        visible={showAddEmployeeModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => {
          resetForm();
          setShowAddEmployeeModal(false);
        }}
      >
        <KeyboardAvoidingView
          style={styles.modalKeyboardAvoid}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.modalOverlay}
            keyboardShouldPersistTaps="handled"
            bounces={false}
          >
            <View style={styles.modalContent}>
              <View style={styles.modalIconContainer}>
                <Text style={styles.modalIcon}>👤</Text>
              </View>
              <Text style={styles.modalTitle}>Add New Employee</Text>
              <Text style={styles.modalSubtitle}>Create a local employee profile record</Text>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Full Name *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Enter full name"
                  placeholderTextColor="rgba(255, 255, 255, 0.2)"
                  value={formName}
                  onChangeText={setFormName}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Employee Code *</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="Unique identifier (e.g. EMP102)"
                  placeholderTextColor="rgba(255, 255, 255, 0.2)"
                  value={formCode}
                  onChangeText={setFormCode}
                  autoCapitalize="characters"
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Department (Optional)</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Engineering, Sales"
                  placeholderTextColor="rgba(255, 255, 255, 0.2)"
                  value={formDept}
                  onChangeText={setFormDept}
                />
              </View>

              <View style={styles.formGroup}>
                <Text style={styles.inputLabel}>Designation (Optional)</Text>
                <TextInput
                  style={styles.formInput}
                  placeholder="e.g. Lead, Senior Staff"
                  placeholderTextColor="rgba(255, 255, 255, 0.2)"
                  value={formDesig}
                  onChangeText={setFormDesig}
                />
              </View>

              <View style={styles.modalActions}>
                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={busy || !formName.trim() || !formCode.trim()}
                  onPress={handleAddEmployee}
                  style={[
                    styles.modalSaveBtn,
                    (busy || !formName.trim() || !formCode.trim()) && styles.modalBtnDisabled,
                  ]}
                >
                  <Text
                    style={[
                      styles.modalSaveBtnText,
                      (busy || !formName.trim() || !formCode.trim()) && styles.modalBtnTextDisabled,
                    ]}
                  >
                    Save Record
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  activeOpacity={0.8}
                  disabled={busy}
                  onPress={() => {
                    resetForm();
                    setShowAddEmployeeModal(false);
                  }}
                  style={[styles.modalCancelBtn, busy && styles.modalBtnDisabled]}
                >
                  <Text style={styles.modalCancelBtnText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </Modal>
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 32,
    gap: 20,
  },
  statsContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(25, 12, 50, 0.45)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statBoxDivider: {
    width: 1.5,
    height: 40,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  statVal: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '900',
  },
  statLabel: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
    fontWeight: '500',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  gridCell: {
    width: '47.8%',
  },
  dashboardCard: {
    height: 140,
    backgroundColor: 'rgba(25, 12, 50, 0.4)',
    borderWidth: 1.5,
    borderRadius: 20,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
  },
  cardPinkBorder: {
    borderColor: 'rgba(255, 27, 107, 0.25)',
  },
  cardCyanBorder: {
    borderColor: 'rgba(69, 202, 255, 0.25)',
  },
  cardIcon: {
    fontSize: 28,
    marginBottom: 8,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
    textAlign: 'center',
  },
  cardDesc: {
    color: '#94A3B8',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 4,
    lineHeight: 13,
  },
  exitContainer: {
    marginTop: 10,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#150A26',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    padding: 24,
    width: '100%',
    maxWidth: 440,
    gap: 14,
    shadowColor: '#6A0DAD',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
  },
  modalIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(69, 202, 255, 0.1)',
    borderWidth: 1,
    borderColor: '#45CAFF',
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
    marginBottom: 4,
  },
  modalIcon: {
    fontSize: 22,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
  },
  modalSubtitle: {
    color: '#94A3B8',
    fontSize: 12,
    textAlign: 'center',
    marginTop: -8,
    marginBottom: 10,
  },
  formGroup: {
    gap: 4,
  },
  inputLabel: {
    color: '#CBD5E1',
    fontSize: 12,
    fontWeight: '600',
  },
  formInput: {
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    color: '#FFFFFF',
    fontSize: 14,
  },
  modalKeyboardAvoid: {
    flex: 1,
  },
  modalActions: {
    gap: 12,
    marginTop: 16,
  },
  modalSaveBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#FF1B6B',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF1B6B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  modalSaveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  modalCancelBtn: {
    height: 50,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelBtnText: {
    color: '#E2E8F0',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  modalBtnDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    shadowOpacity: 0,
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  modalBtnTextDisabled: {
    color: '#94A3B8',
  },
});

