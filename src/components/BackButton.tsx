import React from 'react';
import { TouchableOpacity, Image, StyleSheet } from 'react-native';
import { useNavigation } from '@react-navigation/native';

export const BackButton = () => {
  const navigation = useNavigation();
  return (
    <TouchableOpacity style={styles.container} onPress={() => navigation.goBack()} accessibilityLabel="Back">
      <Image source={require('../../assets/back_arrow.png')} style={styles.icon} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 8,
    position: 'absolute',
    top: 16,
    left: 16,
    zIndex: 10,
  },
  icon: {
    width: 24,
    height: 24,
    tintColor: '#F8FAFC',
  },
});
