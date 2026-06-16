import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {FaceScanResultPanel} from '../../components/FaceScanResultPanel';
import {StatusPill} from '../../components/StatusPill';
import {TerminalButton} from '../../components/TerminalButton';
import {TerminalLayout} from '../../components/TerminalLayout';
import {RootStackParamList} from '../../navigation/types';
import {clearAttendanceResult} from '../../store/attendanceSlice';
import {useAppDispatch, useAppSelector} from '../../store/hooks';

type Props = NativeStackScreenProps<RootStackParamList, 'AttendanceSuccess'>;

export const AttendanceSuccessScreen = ({navigation}: Props) => {
  const dispatch = useAppDispatch();
  const result = useAppSelector(state => state.attendance.result);
  const lastFaceScanDisplay = useAppSelector(state => state.attendance.lastFaceScanDisplay);
  const faceScanDisplay = result?.faceScanDisplay ?? lastFaceScanDisplay;

  const done = () => {
    dispatch(clearAttendanceResult());
    navigation.replace('AttendanceIdle');
  };

  return (
    <TerminalLayout
      title="Face scan successful"
      subtitle="Attendance recorded on this device. Review the full response below.">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerPanel}>
          <StatusPill label="Success" tone="ok" />
          <Text style={styles.name}>{result?.employee.name ?? 'Employee'}</Text>
          <Text style={styles.detail}>
            {result?.attendanceType === 'CHECK_OUT' ? 'Check-Out' : 'Check-In'} · Match{' '}
            {result ? `${(result.matchScore * 100).toFixed(1)}%` : '—'}
          </Text>
        </View>

        {faceScanDisplay ? <FaceScanResultPanel result={faceScanDisplay} /> : null}
      </ScrollView>

      <TerminalButton label="Done" onPress={done} />
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    marginBottom: 12,
  },
  scrollContent: {
    gap: 14,
    paddingBottom: 8,
  },
  headerPanel: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#14532D',
    backgroundColor: '#052E16',
    padding: 20,
    marginBottom: 14,
    gap: 10,
  },
  name: {
    color: '#F8FAFC',
    fontSize: 28,
    fontWeight: '800',
  },
  detail: {
    color: '#BBF7D0',
    fontSize: 16,
  },
});
