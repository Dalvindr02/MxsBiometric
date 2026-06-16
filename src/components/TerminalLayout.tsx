import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackgroundGradient } from './AppGradient';

type Props = {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
};

export const TerminalLayout = ({ title, subtitle, children }: Props) => {
  const navigation = useNavigation<any>();
  
  // Back button is shown if there is history, except for the AttendanceIdle root screen
  const canGoBack = navigation.canGoBack();

  return (
    <AppBackgroundGradient style={styles.gradientContainer}>
      <SafeAreaView style={styles.safeArea} edges={['top', 'left', 'right']}>
        <View style={styles.container}>
          {/* Strict Top Header Structure */}
          <View style={styles.header}>
            <View style={styles.headerTopRow}>
              {canGoBack ? (
                <TouchableOpacity
                  style={styles.backButton}
                  onPress={() => navigation.goBack()}
                  accessibilityLabel="Go back"
                >
                  <Text style={styles.backButtonText}>←</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.placeholder} />
              )}
              
              <View style={styles.titleContainer}>
                <Text style={styles.title} numberOfLines={1} ellipsizeMode="tail">
                  {title}
                </Text>
              </View>

              <View style={styles.placeholder} />
            </View>
            
            {subtitle ? (
              <View style={styles.subtitleContainer}>
                <Text style={styles.subtitle}>{subtitle}</Text>
              </View>
            ) : null}
          </View>

          {/* Screen Content */}
          <View style={styles.content}>{children}</View>
        </View>
      </SafeAreaView>
    </AppBackgroundGradient>
  );
};

const styles = StyleSheet.create({
  gradientContainer: {
    flex: 1,
  },
  safeArea: {
    flex: 1,
  },
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  header: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 16,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: 48,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 27, 107, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 27, 107, 0.4)',
    shadowColor: 'rgb(255, 27, 107)',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
  },
  backButtonText: {
    color: '#FF1B6B',
    fontSize: 22,
    fontWeight: '800',
    marginTop: -2, // Offset arrow vertically slightly
  },
  titleContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  title: {
    color: '#F8FAFC',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.5,
    textAlign: 'center',
    textTransform: 'capitalize',
  },
  placeholder: {
    width: 44,
    height: 44,
  },
  subtitleContainer: {
    marginTop: 6,
    alignItems: 'center',
  },
  subtitle: {
    color: '#CBD5E1',
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    opacity: 0.85,
  },
  content: {
    flex: 1,
  },
});

