import React from 'react';
import {ScrollView, StyleSheet, Text, View} from 'react-native';
import type {FaceScanDisplay} from '../types/domain';
import {StatusPill} from './StatusPill';

type Props = {
  result: FaceScanDisplay;
};

const Row = ({label, value}: {label: string; value: string}) => (
  <View style={styles.row}>
    <Text style={styles.label}>{label}</Text>
    <Text style={styles.value}>{value}</Text>
  </View>
);

export const FaceScanResultPanel = ({result}: Props) => {
  const isSuccess = result.status === 'SUCCESS';

  return (
    <View style={[styles.panel, isSuccess ? styles.panelSuccess : styles.panelFailed]}>
      <Text style={styles.headline}>
        {isSuccess ? '✓ Face scanned successfully' : '✗ Face scan failed'}
      </Text>
      <StatusPill
        label={isSuccess ? 'SUCCESS' : 'FAILED'}
        tone={isSuccess ? 'ok' : 'error'}
      />
      <Text style={styles.summary}>{result.summary}</Text>
      <ScrollView style={styles.scroll} nestedScrollEnabled>
        {result.details.map(row => (
          <Row key={row.label} label={row.label} value={row.value} />
        ))}
      </ScrollView>
      <Text style={styles.timestamp}>Scanned at {result.scannedAt}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  panel: {
    borderRadius: 8,
    borderWidth: 2,
    padding: 16,
    gap: 10,
    minHeight: 200,
  },
  headline: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
  },
  panelSuccess: {
    borderColor: '#14532D',
    backgroundColor: '#052E16',
  },
  panelFailed: {
    borderColor: '#7F1D1D',
    backgroundColor: '#450A0A',
  },
  summary: {
    color: '#F8FAFC',
    fontSize: 17,
    fontWeight: '700',
  },
  scroll: {
    maxHeight: 200,
  },
  row: {
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  label: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
    marginBottom: 2,
  },
  value: {
    color: '#E2E8F0',
    fontSize: 15,
  },
  timestamp: {
    color: '#94A3B8',
    fontSize: 12,
  },
});
