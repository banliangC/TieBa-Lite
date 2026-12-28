import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  TiebaWebViewHandle,
  TiebaWebViewProps,
} from '@/components/TiebaWebView';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

export type { TiebaWebViewHandle, TiebaWebViewProps };

export function TiebaWebView({ uri }: TiebaWebViewProps) {
  const { palette } = useApp();

  return (
    <View style={styles.webFallback}>
      <View
        style={[
          styles.fallbackIcon,
          { backgroundColor: palette.accentSoft },
        ]}>
        <Ionicons
          name="phone-portrait-outline"
          size={36}
          color={palette.accent}
        />
      </View>
      <Text style={[styles.fallbackTitle, { color: palette.text }]}>
        内置网页登录请在 iPhone 上使用
      </Text>
      <Text
        style={[
          styles.fallbackDesc,
          { color: palette.textSecondary },
        ]}>
        电脑浏览器预览模式下不支持内嵌第三方网页。你可以用手机 Expo Go 打开此页直接登录，或者点击下方在浏览器中打开百度贴吧网页版。
      </Text>
      <Pressable
        onPress={() => Linking.openURL(uri).catch(() => {})}
        style={[styles.openBtn, { backgroundColor: palette.accent }]}>
        <Text style={styles.openBtnText}>在浏览器打开百度贴吧</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  webFallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
  },
  fallbackIcon: {
    width: 72,
    height: 72,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fallbackTitle: {
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  fallbackDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  openBtn: {
    marginTop: 6,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
  },
  openBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
