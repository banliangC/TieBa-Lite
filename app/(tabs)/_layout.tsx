import { Tabs } from 'expo-router';
import { NativeTabs } from 'expo-router/native-tabs';
import React from 'react';
import { Platform } from 'react-native';

import { LiquidGlassTabBar } from '@/components/LiquidGlassTabBar';
import { useApp } from '@/store/AppContext';

const SUPPORTS_SYSTEM_LIQUID_GLASS =
  Platform.OS === 'ios' && parseFloat(String(Platform.Version)) >= 26;

export default function TabLayout() {
  const { palette, unreadCount } = useApp();

  // iOS 26+ 使用 Apple 原生 Liquid Glass 底部导航栏（3 个精简标签：进吧 / 消息 / 我的）
  if (SUPPORTS_SYSTEM_LIQUID_GLASS) {
    return (
      <NativeTabs
        tintColor={palette.accent}
        iconColor={{
          default: palette.textSecondary,
          selected: palette.accent,
        }}
        labelStyle={{
          default: { color: palette.textSecondary },
          selected: { color: palette.accent, fontWeight: '600' },
        }}
        badgeBackgroundColor={palette.danger}
        minimizeBehavior="onScrollDown">
        <NativeTabs.Trigger name="index">
          <NativeTabs.Trigger.Icon
            sf={{
              default: 'square.grid.2x2',
              selected: 'square.grid.2x2.fill',
            }}
            md="grid_view"
          />
          <NativeTabs.Trigger.Label>进吧</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="messages">
          <NativeTabs.Trigger.Icon
            sf={{
              default: 'bubble.left.and.bubble.right',
              selected: 'bubble.left.and.bubble.right.fill',
            }}
            md="forum"
          />
          <NativeTabs.Trigger.Label>消息</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Badge hidden={unreadCount === 0}>
            {unreadCount > 0 ? String(unreadCount) : undefined}
          </NativeTabs.Trigger.Badge>
        </NativeTabs.Trigger>

        <NativeTabs.Trigger name="profile">
          <NativeTabs.Trigger.Icon
            sf={{
              default: 'person.crop.circle',
              selected: 'person.crop.circle.fill',
            }}
            md="account_circle"
          />
          <NativeTabs.Trigger.Label>我的</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      </NativeTabs>
    );
  }

  // iOS 18 及更早版本、Web 浏览器、Android 使用悬浮液态玻璃胶囊导航栏
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <LiquidGlassTabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: '进吧' }} />
      <Tabs.Screen name="messages" options={{ title: '消息' }} />
      <Tabs.Screen name="profile" options={{ title: '我的' }} />
    </Tabs>
  );
}
