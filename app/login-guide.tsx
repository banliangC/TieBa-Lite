import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

const STEPS = [
  {
    icon: 'checkmark-circle-outline' as const,
    title: '第一阶段（已完成）',
    desc: '清爽 iOS 界面、进吧与一键签到、发现筛选、贴吧主页、楼层详情、楼中楼抽屉、发回帖演示、深浅色与字号设置、GitHub 自动打包 iOS 配置。',
  },
  {
    icon: 'globe-outline' as const,
    title: '第二阶段：安全登录',
    desc: '内置网页登录窗口（WebView），由你本人在官方页面输入账号并手动完成可能出现的安全验证，登录后的凭证仅保存在你 iPhone 自己的系统钥匙串（Keychain）里。',
  },
  {
    icon: 'layers-outline' as const,
    title: '第三阶段：接入真实数据源',
    desc: '项目已预留统一的 data/repository.ts 数据接口层。后续只需按契约新增 RealTiebaRepository，所有页面会自动切换为真实内容，无需推倒重做。',
  },
  {
    icon: 'cloud-download-outline' as const,
    title: '免 Mac 安装到 iPhone',
    desc: '开发期可直接用 App Store 免费下载的 Expo Go 扫码预览；定稿后可用 GitHub Actions 或 Expo EAS 云端生成安装包（.ipa），再通过 SideStore / AltStore 安装。',
  },
];

export default function LoginGuideScreen() {
  const { palette } = useApp();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 14),
            backgroundColor: palette.surface,
            borderBottomColor: palette.separator,
          },
        ]}>
        <Text style={[styles.headerTitle, { color: palette.text }]}>
          清吧开发路线与账号说明
        </Text>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={[styles.closeBtn, { backgroundColor: palette.inputBg }]}>
          <Ionicons name="close" size={18} color={palette.textSecondary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 22) + 12 },
        ]}>
        <View
          style={[
            styles.hero,
            {
              backgroundColor: palette.accentSoft,
              borderColor: palette.separator,
            },
          ]}>
          <Ionicons name="sparkles" size={26} color={palette.accent} />
          <Text style={[styles.heroTitle, { color: palette.text }]}>
            当前为本地清爽演示版
          </Text>
          <Text style={[styles.heroDesc, { color: palette.textSecondary }]}>
            不需要懂编程，也不需要登录账号，你现在就可以直接体验完整的逛吧、看楼、楼中楼、签到、收藏和发帖流程。
          </Text>
        </View>

        <View
          style={[
            styles.card,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          {STEPS.map((item, idx) => (
            <View
              key={item.title}
              style={[
                styles.stepRow,
                idx > 0 && {
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderTopColor: palette.separator,
                },
              ]}>
              <View
                style={[
                  styles.iconWrap,
                  { backgroundColor: palette.accentSoft },
                ]}>
                <Ionicons name={item.icon} size={20} color={palette.accent} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[styles.stepTitle, { color: palette.text }]}>
                  {item.title}
                </Text>
                <Text
                  style={[
                    styles.stepDesc,
                    { color: palette.textSecondary },
                  ]}>
                  {item.desc}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <Pressable
          onPress={() => router.back()}
          style={[styles.doneBtn, { backgroundColor: palette.accent }]}>
          <Text style={styles.doneText}>我知道了，继续体验</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
  },
  closeBtn: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    padding: 16,
    gap: 16,
  },
  hero: {
    borderRadius: RADIUS.card,
    padding: 18,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  heroTitle: {
    fontSize: 19,
    fontWeight: '800',
  },
  heroDesc: {
    fontSize: 14,
    lineHeight: 21,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 15,
    gap: 12,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  stepDesc: {
    fontSize: 13.5,
    lineHeight: 20,
  },
  doneBtn: {
    alignItems: 'center',
    paddingVertical: 14,
    borderRadius: RADIUS.control,
  },
  doneText: {
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '700',
  },
});
