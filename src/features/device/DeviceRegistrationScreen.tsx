import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TerminalButton } from '../../components/TerminalButton';
import { TerminalLayout } from '../../components/TerminalLayout';
import { RootStackParamList } from '../../navigation/types';
import { registerDevice } from '../../store/deviceSlice';
import { useAppDispatch, useAppSelector } from '../../store/hooks';
import { runFullSync } from '../../store/syncSlice';

type Props = NativeStackScreenProps<RootStackParamList, 'DeviceRegistration'>;

export const DeviceRegistrationScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const { loading, error, isRegistered } = useAppSelector(
    state => state.device,
  );
  const [deviceCode, setDeviceCode] = React.useState('');
  const [apiKey, setApiKey] = React.useState('');

  React.useEffect(() => {
    if (isRegistered) {
      dispatch(runFullSync());
      navigation.replace('AttendanceIdle');
    }
  }, [dispatch, isRegistered, navigation]);

  const submit = () => {
    dispatch(
      registerDevice({ deviceCode: deviceCode.trim(), apiKey: apiKey.trim() }),
    );
  };

  return (
    <TerminalLayout
      title="Register device"
      subtitle="Enter the device code and API key issued by MaxxStations Admin."
    >
      <View style={styles.form}>
        <TextInput
          autoCapitalize="characters"
          onChangeText={setDeviceCode}
          placeholder="Device Code"
          placeholderTextColor="#94A3B8"
          style={styles.input}
          value={deviceCode}
        />
        <TextInput
          autoCapitalize="none"
          onChangeText={setApiKey}
          placeholder="API Key"
          placeholderTextColor="#94A3B8"
          secureTextEntry
          style={styles.input}
          value={apiKey}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <TerminalButton
          disabled={loading || !deviceCode.trim() || !apiKey.trim()}
          label={loading ? 'Registering...' : 'Register Terminal'}
          onPress={submit}
        />
      </View>
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  form: {
    maxWidth: 520,
    gap: 16,
  },
  input: {
    minHeight: 56,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#334155',
    backgroundColor: '#111827',
    color: '#F8FAFC',
    paddingHorizontal: 16,
    fontSize: 16,
  },
  error: {
    color: '#FDA4AF',
    fontSize: 15,
  },
});
