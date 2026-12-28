import { Ionicons } from '@expo/vector-icons';
import React, { useEffect } from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import type {
  LiveExtractPayload,
  LiveFloorRaw,
  LiveForumRaw,
  LiveThreadDetailRaw,
  LiveThreadRaw,
  LiveTiebaWebViewHandle,
  LiveTiebaWebViewProps,
} from '@/components/LiveTiebaWebView';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

export type {
  LiveExtractPayload,
  LiveFloorRaw,
  LiveForumRaw,
  LiveThreadDetailRaw,
  LiveThreadRaw,
  LiveTiebaWebViewHandle,
  LiveTiebaWebViewProps,
};

export function LiveTiebaWebView({
  uri,
  mode,
  hidden,
  onExtract,
}: LiveTiebaWebViewProps) {
  const { palette } = useApp();

  useEffect(() => {
    onExtract({
      type: 'tieba_extract',
      mode,
      url: uri,
      needsUserAction: false,
      reason: '电脑浏览器预览不支持直连百度贴吧，请在 iPhone 的 Expo Go 中体验实时数据，或切换为「演示模式」。',
      forums: [],
      threads: [],
      threadDetail: null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uri, mode]);

  if (hidden) return null;

  return (
    <View style={styles.fallback}>
      <View
        style={[
          styles.iconWrap,
          { backgroundColor: palette.accentSoft },
        ]}>
        <Ionicons
          name="phone-portrait-outline"
          size={34}
          color={palette.accent}
        />
      </View>
      <Text style={[styles.title, { color: palette.text }]}>
        请在 iPhone 的 Expo Go 中浏览实时贴吧
      </Text>
      <Text style={[styles.desc, { color: palette.textSecondary }]}>
        受电脑浏览器跨域安全限制，这里无法直接内嵌或读取百度贴吧网页。在 iPhone 上用 Expo Go 打开即可共享真实登录态并实时拉取数据。
      </Text>
      <Pressable
        onPress={() => Linking.openURL(uri).catch(() => {})}
        style={[styles.btn, { backgroundColor: palette.accent }]}>
        <Text style={styles.btnText}>在浏览器打开该贴吧页面</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    gap: 12,
  },
  iconWrap: {
    width: 68,
    height: 68,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
  },
  desc: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  btn: {
    marginTop: 4,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
  },
  btnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
