import React from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TerminalLayout } from '../../components/TerminalLayout';
import { TerminalButton } from '../../components/TerminalButton';
import { terminalRepository } from '../../database/terminalRepository';
import { RootStackParamList } from '../../navigation/types';
import type { Employee, EmployeeFace } from '../../types/domain';
import { enrollmentService } from './enrollmentService';

type Props = NativeStackScreenProps<RootStackParamList, 'EmployeeList'>;

export const EmployeeListScreen = ({ navigation }: Props) => {
  const [employees, setEmployees] = React.useState<Employee[]>([]);
  const [faceMap, setFaceMap] = React.useState<Record<number, EmployeeFace>>({});
  const [searchText, setSearchText] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [busy, setBusy] = React.useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const activeList = await terminalRepository.listActiveEmployees();
      setEmployees(activeList);

      const faces = await terminalRepository.listEmployeeFaces();
      const mapping = faces.reduce<Record<number, EmployeeFace>>((acc, face) => {
        acc[face.employeeId] = face;
        return acc;
      }, {});
      setFaceMap(mapping);
    } catch (err) {
      console.warn('Failed to load employee list data:', err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadData);
    loadData();
    return unsubscribe;
  }, [navigation]);

  const handleDeleteEmployee = async (employeeId: number, name: string) => {
    Alert.alert(
      'Delete Employee?',
      `Are you sure you want to completely delete ${name} and all their registered biometric face & fingerprint profiles? This action cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await enrollmentService.deleteEmployee(employeeId);
              Alert.alert('Success', 'Employee deleted successfully.');
              await loadData();
            } catch (err) {
              Alert.alert('Error', 'Failed to delete employee.');
            } finally {
              setBusy(false);
            }
          },
        },
      ],
    );
  };

  const filteredEmployees = React.useMemo(() => {
    const query = searchText.trim().toLowerCase();
    if (!query) return employees;
    return employees.filter(
      emp =>
        emp.name.toLowerCase().includes(query) ||
        String(emp.employeeId).includes(query) ||
        (emp.employeeCode && emp.employeeCode.toLowerCase().includes(query)),
    );
  }, [employees, searchText]);

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(part => part.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <TerminalLayout
      title="Employee List"
      subtitle="View, search, edit, or remove local employee records and profiles."
    >
      {/* Search Input */}
      <View style={styles.searchContainer}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search by name, ID, or employee code..."
          placeholderTextColor="rgba(255, 255, 255, 0.4)"
          value={searchText}
          onChangeText={setSearchText}
          autoCapitalize="none"
          autoCorrect={false}
        />
        {searchText ? (
          <TouchableOpacity onPress={() => setSearchText('')} style={styles.clearSearch}>
            <Text style={styles.clearSearchText}>✕</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {loading && employees.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#45CAFF" />
          <Text style={styles.loadingText}>Loading employees...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredEmployees}
          keyExtractor={item => String(item.employeeId)}
          contentContainerStyle={styles.listContent}
          onRefresh={loadData}
          refreshing={loading}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>
                {searchText ? 'No employees matching search query.' : 'No active employees found.'}
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const hasFace = Boolean(faceMap[item.employeeId]);
            return (
              <View style={[styles.card, hasFace ? styles.cardEnrolled : styles.cardNotEnrolled]}>
                <View style={styles.cardHeader}>
                  {/* Left: Avatar/Icon */}
                  <View style={[styles.avatar, hasFace ? styles.avatarEnrolled : styles.avatarNotEnrolled]}>
                    <Text style={styles.avatarText}>{getInitials(item.name)}</Text>
                  </View>

                  {/* Center: Details */}
                  <View style={styles.detailsContainer}>
                    <Text style={styles.name}>{item.name}</Text>
                    <Text style={styles.meta}>
                      ID: {item.employeeId} {item.employeeCode ? `• Code: ${item.employeeCode}` : ''}
                    </Text>
                    <Text style={styles.department}>
                      {item.department || 'General Department'} {item.designation ? `• ${item.designation}` : ''}
                    </Text>
                  </View>

                  {/* Right: Luxand Status Badge */}
                  <View style={[styles.statusBadge, hasFace ? styles.badgeSuccess : styles.badgeFailed]}>
                    <Text style={[styles.statusText, hasFace ? styles.textSuccess : styles.textFailed]}>
                      {hasFace ? 'FACE ENROLLED' : 'NO BIOMETRICS'}
                    </Text>
                  </View>
                </View>

                {/* Actions */}
                <View style={styles.actionsContainer}>
                  <TouchableOpacity
                    style={styles.editBtn}
                    onPress={() => navigation.navigate('EmployeeEnrollment', { employeeId: item.employeeId })}
                    disabled={busy}
                  >
                    <Text style={styles.editBtnText}>✏️ Edit Profile</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDeleteEmployee(item.employeeId, item.name)}
                    disabled={busy}
                  >
                    <Text style={styles.deleteBtnText}>🗑️ Delete</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          }}
        />
      )}
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  searchContainer: {
    position: 'relative',
    marginBottom: 16,
  },
  searchInput: {
    height: 50,
    backgroundColor: 'rgba(25, 12, 50, 0.4)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 14,
    paddingHorizontal: 16,
    color: '#FFFFFF',
    fontSize: 15,
  },
  clearSearch: {
    position: 'absolute',
    right: 14,
    top: 15,
  },
  clearSearchText: {
    color: '#94A3B8',
    fontSize: 16,
    fontWeight: '700',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
  },
  loadingText: {
    color: '#CBD5E1',
    marginTop: 12,
    fontSize: 15,
  },
  listContent: {
    paddingBottom: 24,
    gap: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 15,
  },
  card: {
    backgroundColor: 'rgba(25, 12, 50, 0.45)',
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    gap: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  cardEnrolled: {
    borderColor: 'rgba(69, 202, 255, 0.2)',
  },
  cardNotEnrolled: {
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  avatarEnrolled: {
    backgroundColor: 'rgba(69, 202, 255, 0.12)',
    borderColor: '#45CAFF',
  },
  avatarNotEnrolled: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  avatarText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 16,
    letterSpacing: 0.5,
  },
  detailsContainer: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  meta: {
    color: '#CBD5E1',
    fontSize: 12,
  },
  department: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeSuccess: {
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
    borderColor: 'rgba(52, 211, 153, 0.3)',
  },
  badgeFailed: {
    backgroundColor: 'rgba(148, 163, 184, 0.05)',
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  statusText: {
    fontSize: 9,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  textSuccess: {
    color: '#34D399',
  },
  textFailed: {
    color: '#94A3B8',
  },
  actionsContainer: {
    flexDirection: 'row',
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
    paddingTop: 12,
  },
  editBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(69, 202, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(69, 202, 255, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editBtnText: {
    color: '#45CAFF',
    fontWeight: '700',
    fontSize: 13,
  },
  deleteBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(190, 18, 60, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(190, 18, 60, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteBtnText: {
    color: '#FDA4AF',
    fontWeight: '700',
    fontSize: 13,
  },
});
