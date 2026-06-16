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

type Props = NativeStackScreenProps<RootStackParamList, 'AttendanceFailed'>;

export const AttendanceFailedScreen = ({navigation}: Props) => {
  const dispatch = useAppDispatch();
  const error = useAppSelector(state => state.attendance.error);
  const faceScanDisplay = useAppSelector(state => state.attendance.lastFaceScanDisplay);

  const retry = () => {
    dispatch(clearAttendanceResult());
    navigation.replace('AttendanceIdle');
  };

  return (
    <TerminalLayout
      title="Face scan failed"
      subtitle="Verification did not complete. Full response details are below.">
      <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
        <View style={styles.headerPanel}>
          <StatusPill label="Failed" tone="error" />
          <Text style={styles.message}>{error ?? 'No matching local template found.'}</Text>
        </View>

        {faceScanDisplay ? <FaceScanResultPanel result={faceScanDisplay} /> : null}
      </ScrollView>

      <TerminalButton label="Try Again" onPress={retry} />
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
    borderColor: '#7F1D1D',
    backgroundColor: '#450A0A',
    padding: 20,
    marginBottom: 14,
    gap: 10,
  },
  message: {
    color: '#FECACA',
    fontSize: 18,
    fontWeight: '600',
  },
});
