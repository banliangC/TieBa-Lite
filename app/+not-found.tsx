import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

export default function NotFoundScreen() {
  const { palette } = useApp();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: palette.background },
      ]}>
      <Ionicons
        name="compass-outline"
        size={48}
        color={palette.textTertiary}
      />
      <Text style={[styles.title, { color: palette.text }]}>
        这个页面不存在
      </Text>
      <Pressable
        onPress={() => router.replace('/')}
        style={[styles.button, { backgroundColor: palette.accent }]}>
        <Text style={styles.buttonText}>回到首页</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 14,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
  },
  button: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
    marginTop: 4,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
