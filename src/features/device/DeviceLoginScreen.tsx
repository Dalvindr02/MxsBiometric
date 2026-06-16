import React from 'react';
import {StyleSheet, TextInput} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {TerminalButton} from '../../components/TerminalButton';
import {TerminalLayout} from '../../components/TerminalLayout';
import {RootStackParamList} from '../../navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'DeviceLogin'>;

export const DeviceLoginScreen = ({navigation}: Props) => {
  const [pin, setPin] = React.useState('');

  return (
    <TerminalLayout title="Device login" subtitle="Enter the terminal admin PIN.">
      <TextInput
        keyboardType="number-pad"
        maxLength={8}
        onChangeText={setPin}
        placeholder="Admin PIN"
        placeholderTextColor="#94A3B8"
        secureTextEntry
        style={styles.input}
        value={pin}
      />
      <TerminalButton
        disabled={pin.length < 4}
        label="Continue"
        onPress={() => navigation.replace('AdminLogin')}
      />
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  input: {
    maxWidth: 360,
    minHeight: 56,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    backgroundColor: '#111827',
    color: '#F8FAFC',
    paddingHorizontal: 16,
    fontSize: 16,
    marginBottom: 16,
  },
});
