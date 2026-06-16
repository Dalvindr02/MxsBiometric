import React from 'react';
import { NavigationContainer, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { AttendanceFailedScreen } from '../features/attendance/AttendanceFailedScreen';
import { AttendanceIdleScreen } from '../features/attendance/AttendanceIdleScreen';
import { AttendanceSuccessScreen } from '../features/attendance/AttendanceSuccessScreen';
import { DeviceLoginScreen } from '../features/device/DeviceLoginScreen';
import { DeviceRegistrationScreen } from '../features/device/DeviceRegistrationScreen';
import { SplashScreen } from '../features/device/SplashScreen';
import { AdminLoginScreen } from '../features/enrollment/AdminLoginScreen';
import { EmployeeEnrollmentScreen } from '../features/enrollment/EmployeeEnrollmentScreen';
import { EnrollmentDashboardScreen } from '../features/enrollment/EnrollmentDashboardScreen';
import { AddFaceScreen } from '../features/enrollment/AddFaceScreen';
import { DeviceSettingsScreen } from '../features/settings/DeviceSettingsScreen';
import { SyncStatusScreen } from '../features/sync/SyncStatusScreen';
import { ScanFaceVerificationScreen } from '../features/attendance/ScanFaceVerificationScreen';
import { EmployeeListScreen } from '../features/enrollment/EmployeeListScreen';
import { AttendanceRecordsScreen } from '../features/attendance/AttendanceRecordsScreen';
import type { RootStackParamList } from './types';

const Stack = createNativeStackNavigator<RootStackParamList>();

const theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#140824',
    card: '#140824',
    primary: '#FF1B6B',
    text: '#F8FAFC',
    border: 'rgba(255, 255, 255, 0.1)',
    notification: '#FF1B6B',
  },
};

export const RootNavigator = () => (
  <NavigationContainer theme={theme}>
    <Stack.Navigator
      screenOptions={{ headerShown: false, gestureEnabled: false }}
    >
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen
        name="DeviceRegistration"
        component={DeviceRegistrationScreen}
      />
      <Stack.Screen name="DeviceLogin" component={DeviceLoginScreen} />
      <Stack.Screen name="AttendanceIdle" component={AttendanceIdleScreen} />
      <Stack.Screen
        name="AttendanceSuccess"
        component={AttendanceSuccessScreen}
      />
      <Stack.Screen
        name="AttendanceFailed"
        component={AttendanceFailedScreen}
      />
      <Stack.Screen name="AdminLogin" component={AdminLoginScreen} />
      <Stack.Screen
        name="EmployeeFaceManagement"
        component={EnrollmentDashboardScreen}
      />
      <Stack.Screen name="EmployeeList" component={EmployeeListScreen} />
      <Stack.Screen name="AttendanceRecords" component={AttendanceRecordsScreen} />
      <Stack.Screen
        name="EmployeeEnrollment"
        component={EmployeeEnrollmentScreen}
      />
      <Stack.Screen name="AddFace" component={AddFaceScreen} />
      <Stack.Screen name="SyncStatus" component={SyncStatusScreen} />
      <Stack.Screen name="DeviceSettings" component={DeviceSettingsScreen} />
      <Stack.Screen name="ScanFaceVerification" component={ScanFaceVerificationScreen} />
    </Stack.Navigator>
  </NavigationContainer>
);
