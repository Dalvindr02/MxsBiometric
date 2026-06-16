import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TerminalLayout } from '../../components/TerminalLayout';
import { StatusPill } from '../../components/StatusPill';
import { terminalRepository } from '../../database/terminalRepository';
import { RootStackParamList } from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'AttendanceRecords'>;

export const AttendanceRecordsScreen = ({ navigation }: Props) => {
  const [records, setRecords] = React.useState<any[]>([]);
  const [loading, setLoading] = React.useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const list = await terminalRepository.listAttendanceRecords();
      setRecords(list);
    } catch (err) {
      console.warn('Failed to load attendance records:', err);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    const unsubscribe = navigation.addListener('focus', loadData);
    loadData();
    return unsubscribe;
  }, [navigation]);

  const formatTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return '--:--';
    }
  };

  const formatDate = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return 'Unknown Date';
    }
  };

  const getSyncStatusColor = (status: string) => {
    switch (status) {
      case 'SYNCED':
        return 'ok';
      case 'PENDING':
      case 'UPLOADING_PHOTO':
      case 'SUBMITTING':
        return 'warn';
      case 'FAILED':
      default:
        return 'error';
    }
  };

  return (
    <TerminalLayout
      title="Attendance Records"
      subtitle="Local log of face and fingerprint attendance events recorded on this device."
    >
      {loading && records.length === 0 ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#FF1B6B" />
          <Text style={styles.loadingText}>Loading attendance logs...</Text>
        </View>
      ) : (
        <FlatList
          data={records}
          keyExtractor={item => String(item.localId)}
          contentContainerStyle={styles.listContent}
          onRefresh={loadData}
          refreshing={loading}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No attendance records found on this terminal.</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isCheckIn = item.attendanceType === 'CHECK_IN';
            return (
              <View style={[styles.card, isCheckIn ? styles.cardCheckIn : styles.cardCheckOut]}>
                <View style={styles.cardHeader}>
                  <View style={styles.leftCol}>
                    <Text style={styles.employeeName}>{item.employeeName || 'Unknown Employee'}</Text>
                    <Text style={styles.employeeCode}>
                      ID: {item.employeeId} {item.employeeCode ? `• Code: ${item.employeeCode}` : ''}
                    </Text>
                  </View>

                  <View style={styles.rightCol}>
                    <View style={[styles.typeBadge, isCheckIn ? styles.badgeCheckIn : styles.badgeCheckOut]}>
                      <Text style={[styles.typeText, isCheckIn ? styles.textCheckIn : styles.textCheckOut]}>
                        {isCheckIn ? '✓ CHECK IN' : '↳ CHECK OUT'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.detailsGrid}>
                  <View style={styles.detailCell}>
                    <Text style={styles.detailLabel}>TIME</Text>
                    <Text style={styles.detailValue}>{formatTime(item.attendanceTime)}</Text>
                  </View>

                  <View style={styles.detailCell}>
                    <Text style={styles.detailLabel}>DATE</Text>
                    <Text style={styles.detailValue}>{formatDate(item.attendanceTime)}</Text>
                  </View>

                  <View style={styles.detailCell}>
                    <Text style={styles.detailLabel}>VERIFICATION</Text>
                    <Text style={styles.detailValue}>
                      {item.verificationType === 'FACE' ? '👤 Face recognition' : '👆 Fingerprint'}
                    </Text>
                  </View>

                  <View style={styles.detailCell}>
                    <Text style={styles.detailLabel}>SYNC STATUS</Text>
                    <View style={styles.statusWrapper}>
                      <StatusPill
                        label={item.syncStatus}
                        tone={getSyncStatusColor(item.syncStatus)}
                      />
                    </View>
                  </View>
                </View>

                {item.lastError && (
                  <View style={styles.errorContainer}>
                    <Text style={styles.errorText}>Sync error: {item.lastError}</Text>
                  </View>
                )}
              </View>
            );
          }}
        />
      )}
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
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
    textAlign: 'center',
  },
  card: {
    backgroundColor: 'rgba(25, 12, 50, 0.45)',
    borderRadius: 18,
    borderWidth: 1.5,
    padding: 16,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
  },
  cardCheckIn: {
    borderColor: 'rgba(52, 211, 153, 0.15)',
  },
  cardCheckOut: {
    borderColor: 'rgba(69, 202, 255, 0.15)',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.05)',
    paddingBottom: 10,
  },
  leftCol: {
    flex: 1,
    gap: 2,
  },
  rightCol: {
    alignItems: 'flex-end',
  },
  employeeName: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  employeeCode: {
    color: '#94A3B8',
    fontSize: 12,
  },
  typeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
  },
  badgeCheckIn: {
    backgroundColor: 'rgba(52, 211, 153, 0.1)',
    borderColor: 'rgba(52, 211, 153, 0.3)',
  },
  badgeCheckOut: {
    backgroundColor: 'rgba(69, 202, 255, 0.1)',
    borderColor: 'rgba(69, 202, 255, 0.3)',
  },
  typeText: {
    fontSize: 10,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  textCheckIn: {
    color: '#34D399',
  },
  textCheckOut: {
    color: '#45CAFF',
  },
  detailsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
  },
  detailCell: {
    width: '50%',
    gap: 2,
  },
  detailLabel: {
    color: '#64748B',
    fontSize: 9,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  detailValue: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
  },
  statusWrapper: {
    alignSelf: 'flex-start',
    marginTop: 2,
  },
  errorContainer: {
    marginTop: 4,
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
    borderRadius: 8,
    padding: 8,
  },
  errorText: {
    color: '#FDA4AF',
    fontSize: 11,
    lineHeight: 14,
  },
});
