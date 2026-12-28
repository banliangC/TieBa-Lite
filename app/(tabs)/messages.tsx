import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ForumAvatar } from '@/components/ForumBadge';
import { TIEBA_AT_ME_URL, TIEBA_REPLY_ME_URL } from '@/lib/tiebaWebScripts';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';
import type { TiebaNotification } from '@/types/tieba';

function getNotificationBadge(type: TiebaNotification['type']) {
  switch (type) {
    case 'reply':
      return { icon: 'chatbubble-ellipses' as const, label: '回复' };
    case 'mention':
      return { icon: 'at' as const, label: '提到我' };
    case 'like':
      return { icon: 'heart' as const, label: '点赞' };
    default:
      return { icon: 'sparkles' as const, label: '通知' };
  }
}

export default function MessagesScreen() {
  const {
    palette,
    fontMultiplier,
    settings,
    session,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();
  const insets = useSafeAreaInsets();

  const isLive = settings.dataSource === 'live';

  if (isLive) {
    return (
      <View style={[styles.screen, { backgroundColor: palette.background }]}>
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingTop: Math.max(insets.top, 14) + 8,
              paddingBottom: Platform.OS === 'ios' ? 120 : 112,
            },
          ]}>
          <Text style={[styles.largeTitle, { color: palette.text }]}>
            消息
          </Text>

          <View
            style={[
              styles.nativeCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            <View
              style={[
                styles.heroIcon,
                {
                  backgroundColor: session.isLoggedIn
                    ? palette.successSoft
                    : palette.accentSoft,
                },
              ]}>
              <Ionicons
                name={
                  session.isLoggedIn
                    ? 'chatbubbles-outline'
                    : 'person-circle-outline'
                }
                size={34}
                color={session.isLoggedIn ? palette.success : palette.accent}
              />
            </View>

            <Text style={[styles.nativeTitle, { color: palette.text }]}>
              {session.isLoggedIn
                ? `${session.displayName} 的消息中心`
                : '登录百度账号查看消息'}
            </Text>

            <Text
              style={[styles.nativeDesc, { color: palette.textSecondary }]}>
              {session.isLoggedIn
                ? '百度未向第三方公开私信与回复箱的 JSON 接口；你可以点下方直接打开系统安全窗口查看「回复我的」或「@我的」。'
                : '登录后即可关联你的百度贴吧账号，查看回复与 @ 提醒。'}
            </Text>

            {!session.isLoggedIn ? (
              <Pressable
                onPress={() => router.push('/login')}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: palette.accent },
                ]}>
                <Text style={styles.primaryBtnText}>登录百度账号</Text>
              </Pressable>
            ) : (
              <View style={styles.quickRow}>
                <Pressable
                  onPress={() =>
                    WebBrowser.openBrowserAsync(TIEBA_REPLY_ME_URL).catch(
                      () => {}
                    )
                  }
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: palette.accent },
                  ]}>
                  <Text style={styles.primaryBtnText}>回复我的</Text>
                </Pressable>
                <Pressable
                  onPress={() =>
                    WebBrowser.openBrowserAsync(TIEBA_AT_ME_URL).catch(() => {})
                  }
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: palette.accentSoft },
                  ]}>
                  <Text
                    style={[
                      styles.primaryBtnText,
                      { color: palette.accent },
                    ]}>
                    @我的
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    );
  }

  const handleOpen = (item: TiebaNotification) => {
    markNotificationRead(item.id);
    if (item.threadId) {
      router.push({
        pathname: '/thread/[id]',
        params: { id: item.threadId },
      });
    } else {
      router.push('/login-guide');
    }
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
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.largeTitle, { color: palette.text }]}>
              消息
            </Text>
            <Text style={[styles.subTitle, { color: palette.textTertiary }]}>
              {unreadCount > 0 ? `${unreadCount} 条未读消息` : '全部消息已读'}
            </Text>
          </View>

          {unreadCount > 0 && (
            <Pressable
              onPress={markAllNotificationsRead}
              style={[
                styles.readAllBtn,
                { backgroundColor: palette.accentSoft },
              ]}>
              <Ionicons
                name="checkmark-done"
                size={15}
                color={palette.accent}
              />
              <Text style={[styles.readAllText, { color: palette.accent }]}>
                全部已读
              </Text>
            </Pressable>
          )}
        </View>

        <View
          style={[
            styles.groupCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          {notifications.map((item, idx) => {
            const badge = getNotificationBadge(item.type);
            return (
              <Pressable
                key={item.id}
                onPress={() => handleOpen(item)}
                style={({ pressed }) => [
                  styles.itemRow,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: palette.separator,
                  },
                  pressed && { backgroundColor: palette.surfaceAlt },
                ]}>
                <View style={styles.avatarWrap}>
                  <ForumAvatar
                    char={item.avatarChar}
                    bg={item.avatarBg}
                    size={42}
                    rounded={21}
                  />
                  {!item.isRead && (
                    <View
                      style={[
                        styles.unreadDot,
                        {
                          backgroundColor: palette.danger,
                          borderColor: palette.surface,
                        },
                      ]}
                    />
                  )}
                </View>

                <View style={styles.itemBody}>
                  <View style={styles.itemTop}>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.itemTitle,
                        {
                          color: palette.text,
                          fontSize: 14.5 * fontMultiplier,
                        },
                      ]}>
                      {item.userName}
                    </Text>
                    <Text
                      style={[
                        styles.itemTime,
                        { color: palette.textTertiary },
                      ]}>
                      {item.createdAt}
                    </Text>
                  </View>

                  <View style={styles.typeLine}>
                    <Ionicons
                      name={badge.icon}
                      size={12}
                      color={palette.accent}
                    />
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.typeText,
                        { color: palette.textSecondary },
                      ]}>
                      {item.title}
                    </Text>
                  </View>

                  <Text
                    numberOfLines={2}
                    style={[
                      styles.quoteBox,
                      {
                        backgroundColor: palette.surfaceAlt,
                        color: palette.text,
                        fontSize: 13.5 * fontMultiplier,
                        lineHeight: 19 * fontMultiplier,
                      },
                    ]}>
                    {item.content}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </View>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  largeTitle: {
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.6,
  },
  subTitle: {
    fontSize: 12.5,
    marginTop: 1,
    fontWeight: '500',
  },
  nativeCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  heroIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  nativeTitle: {
    fontSize: 17.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  nativeDesc: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  quickRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: RADIUS.pill,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  readAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
  },
  readAllText: {
    fontSize: 12.5,
    fontWeight: '700',
  },
  groupCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 14,
    gap: 12,
  },
  avatarWrap: {
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    right: -1,
    top: -1,
    width: 11,
    height: 11,
    borderRadius: 6,
    borderWidth: 2,
  },
  itemBody: {
    flex: 1,
    gap: 5,
  },
  itemTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  itemTitle: {
    fontWeight: '700',
    flex: 1,
  },
  itemTime: {
    fontSize: 11.5,
  },
  typeLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  typeText: {
    fontSize: 12.5,
    fontWeight: '500',
    flex: 1,
  },
  quoteBox: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    marginTop: 2,
    overflow: 'hidden',
  },
});
