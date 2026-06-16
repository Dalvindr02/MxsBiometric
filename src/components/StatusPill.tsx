import React from 'react';
import {StyleSheet, Text, View} from 'react-native';

type Props = {
  label: string;
  tone?: 'ok' | 'warn' | 'error' | 'neutral';
};

export const StatusPill = ({label, tone = 'neutral'}: Props) => (
  <View style={[styles.pill, styles[tone]]}>
    <Text style={styles.text}>{label}</Text>
  </View>
);

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  neutral: {
    backgroundColor: '#334155',
  },
  ok: {
    backgroundColor: '#047857',
  },
  warn: {
    backgroundColor: '#A16207',
  },
  error: {
    backgroundColor: '#BE123C',
  },
  text: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '700',
  },
});
