import React from 'react';
import {ActivityIndicator, StyleSheet, Text} from 'react-native';
import {NativeStackScreenProps} from '@react-navigation/native-stack';
import {TerminalLayout} from '../../components/TerminalLayout';
import {RootStackParamList} from '../../navigation/types';
import {bootstrapDevice} from '../../store/deviceSlice';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {isRegisterDeviceBypassEnabled} from '../../config/runtimeFlags';

type Props = NativeStackScreenProps<RootStackParamList, 'Splash'>;

export const SplashScreen = ({navigation}: Props) => {
  const dispatch = useAppDispatch();
  const {bootstrapped, isRegistered, error} = useAppSelector(state => state.device);

  React.useEffect(() => {
    dispatch(bootstrapDevice());
  }, [dispatch]);

  React.useEffect(() => {
    if (!bootstrapped) {
      return;
    }
    navigation.replace(
      isRegistered || isRegisterDeviceBypassEnabled()
        ? 'AttendanceIdle'
        : 'DeviceRegistration',
    );
  }, [bootstrapped, isRegistered, navigation]);

  return (
    <TerminalLayout title="Starting terminal" subtitle="Preparing offline database and device credentials.">
      <ActivityIndicator color="#67E8F9" size="large" />
      {error ? <Text style={styles.error}>{error}</Text> : null}
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  error: {
    marginTop: 16,
    color: '#FDA4AF',
    fontSize: 15,
  },
});
