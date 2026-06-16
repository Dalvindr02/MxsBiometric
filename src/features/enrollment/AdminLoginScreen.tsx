import React from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { TerminalLayout } from '../../components/TerminalLayout';
import { RootStackParamList } from '../../navigation/types';
import { unlockAdmin } from '../../store/deviceSlice';
import { useAppDispatch } from '../../store/hooks';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminLogin'>;

const ADMIN_PIN = '123456';

export const AdminLoginScreen = ({ navigation }: Props) => {
  const dispatch = useAppDispatch();
  const [pin, setPin] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [isFocused, setIsFocused] = React.useState(false);

  const submit = () => {
    if (pin !== ADMIN_PIN) {
      setError('Invalid admin PIN. Please try again.');
      setPin('');
      return;
    }
    try {
      dispatch(unlockAdmin());
      navigation.replace('EmployeeFaceManagement');
    } catch (e) {
      Alert.alert('Error', 'Failed to navigate to Admin Dashboard.');
    }
  };

  const isPinComplete = pin.length === 6;

  return (
    <TerminalLayout
      title="Admin Access Required"
      subtitle="Static PIN authentication for administrative dashboard."
    >
      <KeyboardAvoidingView
        style={styles.keyboardAvoid}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={100}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          bounces={false}
        >
          <View style={styles.glassCard}>
            <View style={styles.iconContainer}>
              <Text style={styles.lockIcon}>🛡️</Text>
            </View>

            <Text style={styles.heading}>Enter Admin PIN</Text>
            <Text style={styles.subheading}>
              Please enter the 6-digit administrative security code
            </Text>

            <TextInput
              keyboardType="number-pad"
              maxLength={6}
              onChangeText={(text) => {
                setError(null);
                setPin(text);
              }}
              onFocus={() => setIsFocused(true)}
              onBlur={() => setIsFocused(false)}
              placeholder="••••••"
              placeholderTextColor="rgba(255, 255, 255, 0.2)"
              secureTextEntry
              style={[
                styles.input,
                isFocused && styles.inputFocused,
                error ? styles.inputError : null,
              ]}
              value={pin}
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            {/* PIN dot indicators */}
            <View style={styles.dotContainer}>
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <View
                  key={i}
                  style={[
                    styles.dot,
                    i < pin.length && styles.dotFilled,
                  ]}
                />
              ))}
            </View>

            <View style={styles.buttonGroup}>
              {/* Authenticate button — custom inline to avoid gradient rendering issue */}
              <TouchableOpacity
                activeOpacity={0.8}
                disabled={!isPinComplete}
                onPress={submit}
                style={[
                  styles.authButton,
                  !isPinComplete && styles.authButtonDisabled,
                ]}
              >
                <Text
                  style={[
                    styles.authButtonText,
                    !isPinComplete && styles.authButtonTextDisabled,
                  ]}
                >
                  Authenticate
                </Text>
              </TouchableOpacity>

              {/* Cancel button */}
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={() => navigation.replace('AttendanceIdle')}
                style={styles.cancelButton}
              >
                <Text style={styles.cancelButtonText}>Cancel</Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </TerminalLayout>
  );
};

const styles = StyleSheet.create({
  keyboardAvoid: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  glassCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: 'rgba(25, 12, 50, 0.45)',
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    padding: 32,
    alignItems: 'center',
    shadowColor: '#6A0DAD',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 20,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(255, 27, 107, 0.12)',
    borderWidth: 1.5,
    borderColor: '#FF1B6B',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  lockIcon: {
    fontSize: 28,
  },
  heading: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  subheading: {
    color: '#94A3B8',
    fontSize: 13,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 18,
  },
  input: {
    width: '100%',
    height: 56,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.25)',
    color: '#FFFFFF',
    paddingHorizontal: 20,
    fontSize: 22,
    letterSpacing: 8,
    textAlign: 'center',
    marginBottom: 16,
  },
  inputFocused: {
    borderColor: '#45CAFF',
    shadowColor: 'rgb(69, 202, 255)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  inputError: {
    borderColor: '#EF4444',
  },
  errorText: {
    color: '#FDA4AF',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 16,
    textAlign: 'center',
  },
  buttonGroup: {
    width: '100%',
    gap: 12,
    marginTop: 16,
  },
  dotContainer: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
    justifyContent: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
  },
  dotFilled: {
    backgroundColor: '#FF1B6B',
    borderColor: '#FF1B6B',
    shadowColor: '#FF1B6B',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
  },
  authButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: '#FF1B6B',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF1B6B',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 10,
  },
  authButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    shadowOpacity: 0,
  },
  authButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  authButtonTextDisabled: {
    color: '#94A3B8',
  },
  cancelButton: {
    height: 54,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButtonText: {
    color: '#E2E8F0',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
});

