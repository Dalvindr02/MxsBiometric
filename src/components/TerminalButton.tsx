import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { AppButtonGradient } from './AppGradient';

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
};

export const TerminalButton = ({ label, onPress, disabled, variant = 'primary' }: Props) => {
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    if (disabled) return;
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
      tension: 120,
      friction: 5,
    }).start();
  };

  const handlePressOut = () => {
    if (disabled) return;
    Animated.spring(scaleAnim, {
      toValue: 1,
      useNativeDriver: true,
      tension: 120,
      friction: 5,
    }).start();
  };

  return (
    <Animated.View style={[{ transform: [{ scale: scaleAnim }] }, styles.wrapper]}>
      <Pressable
        accessibilityRole="button"
        disabled={disabled}
        onPress={onPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={styles.pressable}
      >
        {variant === 'primary' && !disabled ? (
          <AppButtonGradient style={styles.gradientContainer}>
            <Text style={styles.text}>{label}</Text>
          </AppButtonGradient>
        ) : (
          <View style={[
            styles.fallbackContainer, 
            styles[variant], 
            disabled && styles.disabled
          ]}>
            <Text style={[
              styles.text, 
              variant === 'secondary' && styles.secondaryText,
              disabled && styles.disabledText
            ]}>
              {label}
            </Text>
          </View>
        )}
      </Pressable>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: 4,
  },
  pressable: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  gradientContainer: {
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: 'rgb(255, 27, 107)',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  fallbackContainer: {
    minHeight: 52,
    paddingHorizontal: 20,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  primary: {
    backgroundColor: '#FF1B6B', // Fallback color if disabled or gradient fails
  },
  secondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  danger: {
    backgroundColor: '#BE123C',
    borderColor: 'rgba(190, 18, 60, 0.4)',
    shadowColor: '#BE123C',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  disabled: {
    opacity: 0.4,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  text: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.5,
    textAlign: 'center',
  },
  secondaryText: {
    color: '#E2E8F0',
  },
  disabledText: {
    color: '#94A3B8',
  },
});

