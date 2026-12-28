import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ForumAvatar } from '@/components/ForumBadge';
import { SegmentedControl } from '@/components/SegmentedControl';
import { useApp } from '@/store/AppContext';
import { ACCENT_OPTIONS, RADIUS } from '@/theme/palette';
import type {
  AccentKey,
  DataSourceMode,
  FontScale,
  ThemePreference,
} from '@/types/tieba';

export default function ProfileScreen() {
  const {
    palette,
    fontMultiplier,
    session,
    settings,
    liveStatus,
    liveForums,
    liveThreads,
    refreshLiveHome,
    bookmarkedThreadIds,
    historyThreadIds,
    myThreadIds,
    forums,
    updateSettings,
    resetDemoData,
    triggerHaptic,
  } = useApp();
  const insets = useSafeAreaInsets();
  const [resetHint, setResetHint] = useState(false);

  const followedCount = forums.filter((f) => f.isFollowed).length;

  const handleReset = async () => {
    await resetDemoData();
    setResetHint(true);
    setTimeout(() => setResetHint(false), 2000);
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 14) + 8,
            paddingBottom: Platform.OS === 'ios' ? 120 : 112,
          },
        ]}
        showsVerticalScrollIndicator={false}>
        <Text style={[styles.largeTitle, { color: palette.text }]}>我的</Text>

        {/* Account Card */}
        <Pressable
          onPress={() => router.push('/login')}
          style={[
            styles.accountCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          <ForumAvatar
            char={session.avatarChar}
            bg={session.avatarBg}
            uri={session.avatarUrl}
            size={56}
            rounded={28}
          />
          <View style={{ flex: 1, gap: 3 }}>
            <View style={styles.nameRow}>
              <Text style={[styles.displayName, { color: palette.text }]}>
                {session.displayName}
              </Text>
              <View
                style={[
                  styles.modePill,
                  {
                    backgroundColor: session.isLoggedIn
                      ? palette.successSoft
                      : palette.accentSoft,
                  },
                ]}>
                <Text
                  style={[
                    styles.modePillText,
                    {
                      color: session.isLoggedIn
                        ? palette.success
                        : palette.accent,
                    },
                  ]}>
                  {session.isLoggedIn ? '已登录' : '未登录'}
                </Text>
              </View>
            </View>
            <Text
              numberOfLines={1}
              style={[styles.bio, { color: palette.textSecondary }]}>
              {session.isLoggedIn
                ? session.bio
                : '点此打开百度官方登录页，登录真实贴吧账号'}
            </Text>
          </View>
          <Ionicons
            name="chevron-forward"
            size={18}
            color={palette.textTertiary}
          />
        </Pressable>

        {/* Quick Stats (demo mode only so live mode stays 100% real) */}
        {settings.dataSource === 'demo' && (
          <View style={styles.statsGrid}>
          <Pressable
            onPress={() =>
              router.push({
                pathname: '/collection',
                params: { mode: 'bookmarks' },
              })
            }
            style={[
              styles.statCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            <Text style={[styles.statNum, { color: palette.text }]}>
              {bookmarkedThreadIds.length}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
              我的收藏
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/collection',
                params: { mode: 'history' },
              })
            }
            style={[
              styles.statCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            <Text style={[styles.statNum, { color: palette.text }]}>
              {historyThreadIds.length}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
              浏览历史
            </Text>
          </Pressable>

          <Pressable
            onPress={() =>
              router.push({
                pathname: '/collection',
                params: { mode: 'posts' },
              })
            }
            style={[
              styles.statCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            <Text style={[styles.statNum, { color: palette.text }]}>
              {myThreadIds.length}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
              我的发布
            </Text>
          </Pressable>

          <Pressable
            onPress={() => router.navigate('/')}
            style={[
              styles.statCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            <Text style={[styles.statNum, { color: palette.text }]}>
              {followedCount}
            </Text>
            <Text style={[styles.statLabel, { color: palette.textSecondary }]}>
              关注吧
            </Text>
          </Pressable>
        </View>
        )}

        {/* Appearance Section */}
        <Text
          style={[styles.groupHeader, { color: palette.textSecondary }]}>
          外观与阅读
        </Text>
        <View
          style={[
            styles.groupCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          <View style={styles.segmentRow}>
            <Text style={[styles.rowLabel, { color: palette.text }]}>
              主题外观
            </Text>
            <SegmentedControl<ThemePreference>
              value={settings.themePreference}
              onChange={(themePreference) =>
                updateSettings({ themePreference })
              }
              options={[
                { key: 'system', label: '跟随系统' },
                { key: 'light', label: '浅色' },
                { key: 'dark', label: '深色' },
              ]}
            />
          </View>

          <View
            style={[
              styles.segmentRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.separator,
              },
            ]}>
            <Text style={[styles.rowLabel, { color: palette.text }]}>
              主题色
            </Text>
            <View style={styles.accentRow}>
              {ACCENT_OPTIONS.map((opt) => {
                const active = settings.accentKey === opt.key;
                const swatch = palette.isDark ? opt.dark : opt.light;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => {
                      triggerHaptic('light');
                      updateSettings({ accentKey: opt.key as AccentKey });
                    }}
                    style={styles.accentItem}>
                    <View
                      style={[
                        styles.accentCircle,
                        {
                          backgroundColor: swatch,
                          borderColor: active ? palette.text : 'transparent',
                        },
                      ]}>
                      {active && (
                        <Ionicons
                          name="checkmark"
                          size={15}
                          color={
                            palette.isDark && opt.key === 'slate'
                              ? '#111827'
                              : '#FFFFFF'
                          }
                        />
                      )}
                    </View>
                    <Text
                      style={[
                        styles.accentLabel,
                        {
                          color: active
                            ? palette.text
                            : palette.textTertiary,
                          fontWeight: active ? '700' : '500',
                        },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View
            style={[
              styles.segmentRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.separator,
              },
            ]}>
            <Text style={[styles.rowLabel, { color: palette.text }]}>
              阅读字号
            </Text>
            <SegmentedControl<FontScale>
              value={settings.fontScale}
              onChange={(fontScale) => updateSettings({ fontScale })}
              options={[
                { key: 'small', label: '偏小' },
                { key: 'normal', label: '标准' },
                { key: 'large', label: '偏大' },
              ]}
            />
            <View
              style={[
                styles.fontPreview,
                { backgroundColor: palette.surfaceAlt },
              ]}>
              <Text
                style={{
                  color: palette.text,
                  fontSize: 15 * fontMultiplier,
                  lineHeight: 22 * fontMultiplier,
                }}>
                预览：清爽无广告的逛吧体验，切换上方档位可实时调整正文字号。
              </Text>
            </View>
          </View>

          <View
            style={[
              styles.switchRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.separator,
              },
            ]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                紧凑列表模式
              </Text>
              <Text
                style={[styles.rowSub, { color: palette.textTertiary }]}>
                隐藏摘要和缩略图，一屏看更多帖子
              </Text>
            </View>
            <Switch
              value={settings.compactCards}
              onValueChange={(compactCards) =>
                updateSettings({ compactCards })
              }
              trackColor={{ true: palette.accent, false: palette.inputBg }}
            />
          </View>

          <View
            style={[
              styles.switchRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.separator,
              },
            ]}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                轻触震动反馈
              </Text>
              <Text
                style={[styles.rowSub, { color: palette.textTertiary }]}>
                点赞、签到、切换选项时提供 iOS 震动反馈
              </Text>
            </View>
            <Switch
              value={settings.hapticsEnabled}
              onValueChange={(hapticsEnabled) =>
                updateSettings({ hapticsEnabled })
              }
              trackColor={{ true: palette.accent, false: palette.inputBg }}
            />
          </View>
        </View>

        {/* Data & About */}
        <Text
          style={[styles.groupHeader, { color: palette.textSecondary }]}>
          数据源与账号
        </Text>
        <View
          style={[
            styles.groupCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          <View style={styles.segmentRow}>
            <Text style={[styles.rowLabel, { color: palette.text }]}>
              数据模式
            </Text>
            <SegmentedControl<DataSourceMode>
              value={settings.dataSource}
              onChange={(dataSource) => {
                updateSettings({ dataSource });
                if (dataSource === 'live') refreshLiveHome();
              }}
              options={[
                { key: 'live', label: '实时贴吧' },
                { key: 'demo', label: '本地演示' },
              ]}
            />
            <Text style={[styles.rowSub, { color: palette.textTertiary }]}>
              {settings.dataSource === 'live'
                ? liveStatus === 'ready'
                  ? `已联网拉取 ${liveForums.length} 个贴吧、${liveThreads.length} 条实时帖子`
                  : '直连百度贴吧接口渲染纯原生 iOS 卡片（非原网页嵌套）'
                : '使用离线演示数据，适合无网络或先体验界面'}
            </Text>
          </View>

          <Pressable
            onPress={() => router.push('/login')}
            style={[
              styles.navRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.separator,
              },
            ]}>
            <View style={styles.navLeft}>
              <View
                style={[
                  styles.smallIcon,
                  { backgroundColor: palette.successSoft },
                ]}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={17}
                  color={palette.success}
                />
              </View>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                网页登录与账号管理
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={palette.textTertiary}
            />
          </Pressable>

          <Pressable
            onPress={() => router.push('/login-guide')}
            style={[
              styles.navRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.separator,
              },
            ]}>
            <View style={styles.navLeft}>
              <View
                style={[
                  styles.smallIcon,
                  { backgroundColor: palette.accentSoft },
                ]}>
                <Ionicons
                  name="layers-outline"
                  size={17}
                  color={palette.accent}
                />
              </View>
              <Text style={[styles.rowLabel, { color: palette.text }]}>
                开发路线与打包说明
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={16}
              color={palette.textTertiary}
            />
          </Pressable>

          <View
            style={[
              styles.switchRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.separator,
              },
            ]}>
            <Text style={[styles.rowLabel, { color: palette.text }]}>
              在首页显示演示提示条
            </Text>
            <Switch
              value={settings.showDemoBanner}
              onValueChange={(showDemoBanner) =>
                updateSettings({ showDemoBanner })
              }
              trackColor={{ true: palette.accent, false: palette.inputBg }}
            />
          </View>

          <Pressable
            onPress={handleReset}
            style={[
              styles.navRow,
              {
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: palette.separator,
              },
            ]}>
            <View style={styles.navLeft}>
              <View
                style={[
                  styles.smallIcon,
                  { backgroundColor: palette.dangerSoft },
                ]}>
                <Ionicons
                  name="refresh-outline"
                  size={17}
                  color={palette.danger}
                />
              </View>
              <Text style={[styles.rowLabel, { color: palette.danger }]}>
                {resetHint ? '已恢复初始演示数据' : '重置本地演示数据'}
              </Text>
            </View>
          </Pressable>
        </View>

        <Text style={[styles.versionText, { color: palette.textTertiary }]}>
          清吧 v1.0.0（清爽 iOS 原型版）· 本地无广告
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    gap: 14,
  },
  largeTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  accountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 13,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  displayName: {
    fontSize: 18,
    fontWeight: '700',
  },
  modePill: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  modePillText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  bio: {
    fontSize: 12.5,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 13,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 3,
  },
  statNum: {
    fontSize: 18,
    fontWeight: '700',
  },
  statLabel: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  groupHeader: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  groupCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  segmentRow: {
    paddingHorizontal: 15,
    paddingVertical: 13,
    gap: 10,
  },
  accentRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  accentItem: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  accentCircle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  accentLabel: {
    fontSize: 11,
  },
  fontPreview: {
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 10,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 12,
    gap: 12,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  navLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  smallIcon: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '500',
  },
  rowSub: {
    fontSize: 12,
    marginTop: 2,
  },
  versionText: {
    textAlign: 'center',
    fontSize: 12,
    marginTop: 8,
  },
});
