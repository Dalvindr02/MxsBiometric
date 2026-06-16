import React from 'react';
import { StyleSheet, View, ViewStyle } from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

type GradientProps = {
  style?: ViewStyle;
  children?: React.ReactNode;
};

export const AppBackgroundGradient = ({ style, children }: GradientProps) => {
  return (
    <LinearGradient
      colors={['#140824', '#2B1450', '#6A0DAD']}
      style={[styles.container, style]}
      start={{ x: 0.5, y: 0 }}
      end={{ x: 0.5, y: 1 }}
    >
      {children}
    </LinearGradient>
  );
};

export const AppButtonGradient = ({ style, children }: GradientProps) => {
  return (
    <LinearGradient
      colors={['rgb(255,27,107)', 'rgb(69,202,255)']}
      style={[styles.buttonGradient, style]}
      start={{ x: 0, y: 0.5 }}
      end={{ x: 1, y: 0.5 }}
    >
      {children}
    </LinearGradient>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  buttonGradient: {
    flex: 1,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
