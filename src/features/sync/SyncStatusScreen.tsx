import React from 'react';
import {StyleSheet, Text, View} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {StatusPill} from '../../components/StatusPill';
import {TerminalButton} from '../../components/TerminalButton';
import {TerminalLayout} from '../../components/TerminalLayout';
import {RootStackParamList} from '../../navigation/types';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {runFullSync} from '../../store/syncSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'SyncStatus'>;

export const SyncStatusScreen = ({navigation}: Props) => {
  const dispatch = useAppDispatch();
  const sync = useAppSelector(state => state.sync);

  return (
    <TerminalLayout title="Sync status" subtitle="Employees, templates, photos, and attendance records sync incrementally.">
      <View style={styles.panel}>
        <StatusPill label={sync.running ? 'Syncing' : 'Idle'} tone={sync.lastError ? 'warn' : 'ok'} />
        <Text style={styles.line}>Employee sync: {sync.lastEmployeeSync ?? 'Not synced'}</Text>
        <Text style={styles.line}>Template sync: {sync.lastTemplateSync ?? 'Not synced'}</Text>
        <Text style={styles.line}>Attendance sync: {sync.lastAttendanceSync ?? 'Not synced'}</Text>
        {sync.lastError ? <Text style={styles.error}>{sync.lastError}</Text> : null}
      </View>
      <TerminalButton
        disabled={sync.running}
        label={sync.running ? 'Syncing...' : 'Run Sync Now'}
        onPress={() => dispatch(runFullSync())}
      />
      <TerminalButton
        label="Back"
        onPress={() => navigation.goBack()}
        variant="secondary"
      />
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  panel: {
    borderRadius: 8,
    backgroundColor: '#111827',
    borderColor: '#334155',
    borderWidth: 1,
    padding: 18,
    gap: 12,
    marginBottom: 16,
  },
  line: {
    color: '#CBD5E1',
    fontSize: 15,
  },
  error: {
    color: '#FDA4AF',
    fontSize: 15,
  },
});
