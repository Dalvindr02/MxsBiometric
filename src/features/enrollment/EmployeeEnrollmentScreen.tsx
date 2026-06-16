import React from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { StatusPill } from '../../components/StatusPill';
import { TerminalButton } from '../../components/TerminalButton';
import { TerminalLayout } from '../../components/TerminalLayout';
import { terminalRepository } from '../../database/terminalRepository';
import { RootStackParamList } from '../../navigation/types';
import type { Employee, EmployeeFace } from '../../types/domain';
import { enrollmentService } from './enrollmentService';

type Props = NativeStackScreenProps<RootStackParamList, 'EmployeeEnrollment'>;

export const EmployeeEnrollmentScreen = ({ navigation, route }: Props) => {
  const employeeId = route.params?.employeeId;
  const [employee, setEmployee] = React.useState<Employee | null>(null);
  const [employeeFace, setEmployeeFace] = React.useState<EmployeeFace | null>(null);
  const [status, setStatus] = React.useState<string>('Ready');
  const [busy, setBusy] = React.useState(false);
  const [localFaceCount, setLocalFaceCount] = React.useState<number | null>(null);

  // Form states
  const [name, setName] = React.useState('');
  const [code, setCode] = React.useState('');
  const [dept, setDept] = React.useState('');
  const [desig, setDesig] = React.useState('');

  const refreshEmployeeFace = React.useCallback(async () => {
    if (!employeeId) return;

    const loadedEmployee = await terminalRepository.getEmployee(employeeId);
    setEmployee(loadedEmployee);
    if (loadedEmployee) {
      setName(loadedEmployee.name);
      setCode(loadedEmployee.employeeCode);
      setDept(loadedEmployee.department ?? '');
      setDesig(loadedEmployee.designation ?? '');
    }

    const face = await terminalRepository.getEmployeeFace(employeeId);
    setEmployeeFace(face);

    const storedFaces = await terminalRepository.listEmployeeFaces();
    setLocalFaceCount(storedFaces.length);
  }, [employeeId]);

  React.useEffect(() => {
    refreshEmployeeFace();
  }, [refreshEmployeeFace]);

  const handleSaveChanges = async () => {
    if (!name.trim() || !code.trim() || !employeeId || !employee) {
      Alert.alert('Error', 'Name and Employee Code are required fields.');
      return;
    }

    setBusy(true);
    setStatus('Updating employee details...');
    try {
      const updatedEmployee: Employee = {
        ...employee,
        name: name.trim(),
        employeeCode: code.trim().toUpperCase(),
        department: dept.trim() || null,
        designation: desig.trim() || null,
        lastUpdated: new Date().toISOString(),
      };

      await terminalRepository.upsertEmployees([updatedEmployee]);
      Alert.alert('Success', 'Employee details saved successfully.');
      setStatus('Details updated in SQLite.');
      await refreshEmployeeFace();
    } catch (err) {
      setStatus('Failed to save details.');
      Alert.alert('Error', 'Failed to update employee details.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteEmployee = () => {
    if (!employeeId || !employee) return;
    Alert.alert(
      'Delete Employee Completely?',
      `Are you sure you want to delete ${employee.name} and all their registered biometric faces and fingerprint profiles?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            setStatus('Deleting employee from local database...');
            try {
              await enrollmentService.deleteEmployee(employeeId);
              Alert.alert('Success', 'Employee completely deleted.');
              navigation.replace('EmployeeList');
            } catch (error) {
              setStatus('Deletion failed.');
              Alert.alert('Error', 'Failed to delete employee.');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const enrollFace = async () => {
    if (!employeeId) return;
    navigation.navigate('AddFace', { employeeId });
  };

  const deleteFace = async () => {
    if (!employeeId) return;
    setBusy(true);
    setStatus('Removing local face data...');

    try {
      await enrollmentService.deleteFace(employeeId);
      await refreshEmployeeFace();
      setStatus('Employee face removed from local storage.');
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : 'Unable to delete employee face.',
      );
    } finally {
      setBusy(false);
    }
  };

  const enrollFingerprint = async () => {
    if (!employeeId) return;
    setBusy(true);
    setStatus('Capturing fingerprint template...');

    try {
      await enrollmentService.enrollFingerprint(employeeId, 'RIGHT_THUMB');
      setStatus('Fingerprint template saved.');
    } catch (error) {
      setStatus(
        error instanceof Error
          ? error.message
          : 'Fingerprint enrollment failed.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <TerminalLayout
      title="Edit Employee"
      subtitle="Update employee text records and manage local biometric enrollment templates."
    >
      <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
        {/* Card 1: Text Records Form */}
        <View style={styles.glassCard}>
          <Text style={styles.cardTitle}>Employee Information</Text>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Full Name *</Text>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={setName}
              placeholder="e.g. John Doe"
              placeholderTextColor="rgba(255, 255, 255, 0.2)"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Employee Code *</Text>
            <TextInput
              style={styles.input}
              value={code}
              onChangeText={setCode}
              placeholder="e.g. EMP123"
              placeholderTextColor="rgba(255, 255, 255, 0.2)"
              autoCapitalize="characters"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Department</Text>
            <TextInput
              style={styles.input}
              value={dept}
              onChangeText={setDept}
              placeholder="e.g. Engineering, Sales"
              placeholderTextColor="rgba(255, 255, 255, 0.2)"
            />
          </View>

          <View style={styles.formGroup}>
            <Text style={styles.label}>Designation</Text>
            <TextInput
              style={styles.input}
              value={desig}
              onChangeText={setDesig}
              placeholder="e.g. Manager, Developer"
              placeholderTextColor="rgba(255, 255, 255, 0.2)"
            />
          </View>

          <View style={styles.saveContainer}>
            <TerminalButton
              label="Save Changes"
              onPress={handleSaveChanges}
              disabled={busy || !name.trim() || !code.trim()}
              variant="primary"
            />
          </View>
        </View>

        {/* Card 2: Biometrics Section */}
        <View style={styles.glassCard}>
          <Text style={styles.cardTitle}>Biometric Enrollments</Text>
          
          <View style={styles.bioStatusRow}>
            <View style={styles.bioStatusCell}>
              <Text style={styles.bioLabel}>FACE RECOGNITION</Text>
              <Text style={[styles.bioVal, employeeFace ? styles.textSuccess : styles.textFailed]}>
                {employeeFace ? '✓ Registered' : '✕ Not Registered'}
              </Text>
              {employeeFace?.faceImagePath ? (
                <Text style={styles.pathText} numberOfLines={1} ellipsizeMode="tail">
                  Image: {employeeFace.faceImagePath}
                </Text>
              ) : null}
            </View>
          </View>

          <View style={styles.actions}>
            <TerminalButton
              disabled={busy || !employeeId}
              label={employeeFace ? 'Update Face' : 'Add Face'}
              onPress={enrollFace}
            />
            {employeeFace ? (
              <TerminalButton
                disabled={busy}
                label="Delete Face"
                onPress={deleteFace}
                variant="danger"
              />
            ) : null}
          </View>

          <View style={styles.fingerprintSection}>
            <TerminalButton
              disabled={busy || !employeeId}
              label="Enroll Fingerprint"
              onPress={enrollFingerprint}
              variant="secondary"
            />
          </View>
        </View>

        {/* Card 3: Diagnostic Logs */}
        <View style={styles.glassCard}>
          <Text style={styles.cardTitle}>Local SQLite Status</Text>
          <View style={styles.statusPanel}>
            <Text style={styles.detailText}>
              Terminal Face Records count: {localFaceCount === null ? 'Loading…' : localFaceCount}
            </Text>
            <View style={styles.pillWrapper}>
              <StatusPill
                label={status}
                tone={status.toLowerCase().includes('failed') || status.toLowerCase().includes('error') ? 'error' : 'neutral'}
              />
            </View>
          </View>
        </View>

        {/* Card 4: Destructive Delete Employee */}
        <View style={styles.deleteSection}>
          <TerminalButton
            disabled={busy || !employeeId}
            label="Delete Employee Completely"
            onPress={handleDeleteEmployee}
            variant="danger"
          />
        </View>
      </ScrollView>
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  scrollContent: {
    paddingBottom: 40,
    gap: 16,
  },
  glassCard: {
    backgroundColor: 'rgba(25, 12, 50, 0.45)',
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 20,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: 10,
    marginBottom: 4,
  },
  formGroup: {
    gap: 6,
  },
  label: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  input: {
    height: 48,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    color: '#FFFFFF',
    paddingHorizontal: 14,
    fontSize: 14,
  },
  saveContainer: {
    marginTop: 8,
  },
  bioStatusRow: {
    paddingVertical: 4,
  },
  bioStatusCell: {
    gap: 4,
  },
  bioLabel: {
    color: '#64748B',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  bioVal: {
    fontSize: 14,
    fontWeight: '700',
  },
  textSuccess: {
    color: '#34D399',
  },
  textFailed: {
    color: '#94A3B8',
  },
  pathText: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  fingerprintSection: {
    marginTop: 4,
  },
  statusPanel: {
    gap: 8,
  },
  detailText: {
    color: '#CBD5E1',
    fontSize: 13,
  },
  pillWrapper: {
    alignSelf: 'flex-start',
  },
  deleteSection: {
    marginTop: 8,
  },
});

