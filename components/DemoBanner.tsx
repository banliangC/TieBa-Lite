import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

export function DemoBanner() {
  const { palette, settings, updateSettings } = useApp();

  if (!settings.showDemoBanner) return null;

  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: palette.accentSoft,
          borderColor: palette.isDark
            ? 'rgba(10, 132, 255, 0.28)'
            : 'rgba(0, 122, 255, 0.16)',
        },
      ]}>
      <Pressable
        onPress={() => router.push('/login-guide')}
        style={styles.textWrap}>
        <Ionicons name="sparkles-outline" size={16} color={palette.accent} />
        <Text
          numberOfLines={2}
          style={[styles.text, { color: palette.text }]}>
          演示模式：当前使用本地示例数据，点击查看如何接入真实账号。
        </Text>
      </Pressable>
      <Pressable
        onPress={() => updateSettings({ showDemoBanner: false })}
        hitSlop={10}
        style={styles.closeBtn}>
        <Ionicons name="close" size={16} color={palette.textSecondary} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 9,
    gap: 8,
  },
  textWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  text: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
    fontWeight: '500',
  },
  closeBtn: {
    padding: 2,
  },
});
