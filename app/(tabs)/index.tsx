import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DemoBanner } from '@/components/DemoBanner';
import { ForumAvatar, LevelBadge } from '@/components/ForumBadge';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

export default function ForumsHomeScreen() {
  const {
    palette,
    fontMultiplier,
    settings,
    session,
    forums,
    accountForums,
    accountSyncing,
    accountSyncError,
    liveLastUpdated,
    savedLiveKeywords,
    toggleSignIn,
    toggleSavedLiveKeyword,
    signInAllFollowed,
    syncAccountForums,
  } = useApp();
  const insets = useSafeAreaInsets();
  const [refreshing, setRefreshing] = useState(false);
  const [signToast, setSignToast] = useState<string | null>(null);

  const isLive = settings.dataSource === 'live';
  const followedDemoForums = forums.filter((f) => f.isFollowed);
  const unsignedCount = followedDemoForums.filter(
    (f) => !f.isSignedInToday
  ).length;

  const handleSignAll = () => {
    const count = signInAllFollowed();
    if (count > 0) {
      setSignToast(`已为 ${count} 个关注吧完成签到`);
    } else {
      setSignToast('今天关注的吧都签完啦');
    }
    setTimeout(() => setSignToast(null), 2200);
  };

  const handleRefresh = () => {
    setRefreshing(true);
    if (isLive) {
      syncAccountForums();
      setTimeout(() => setRefreshing(false), 1100);
    } else {
      setTimeout(() => setRefreshing(false), 500);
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
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={palette.accent}
          />
        }>
        {/* Header */}
        <View style={styles.titleRow}>
          <View>
            <Text style={[styles.largeTitle, { color: palette.text }]}>
              进吧
            </Text>
            <Text style={[styles.subTitle, { color: palette.textTertiary }]}>
              {isLive
                ? session.isLoggedIn
                  ? `${session.displayName}${
                      liveLastUpdated ? ` · 同步于 ${liveLastUpdated}` : ''
                    }`
                  : '关联百度账号以同步关注的贴吧'
                : '我关注的贴吧（离线演示）'}
            </Text>
          </View>

          <View style={styles.headerBtns}>
            <Pressable
              onPress={() => router.push('/search')}
              hitSlop={8}
              style={[
                styles.iconCircle,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.separator,
                },
              ]}>
              <Ionicons name="search" size={19} color={palette.text} />
            </Pressable>
            {isLive && (
              <Pressable
                onPress={syncAccountForums}
                hitSlop={8}
                style={[
                  styles.iconCircle,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.separator,
                  },
                ]}>
                {accountSyncing ? (
                  <ActivityIndicator size="small" color={palette.accent} />
                ) : (
                  <Ionicons name="refresh" size={18} color={palette.accent} />
                )}
              </Pressable>
            )}
          </View>
        </View>

        {/* Search Pill */}
        <Pressable
          onPress={() => router.push('/search')}
          style={[styles.searchBar, { backgroundColor: palette.inputBg }]}>
          <Ionicons name="search" size={17} color={palette.textTertiary} />
          <Text
            style={[styles.searchPlaceholder, { color: palette.textTertiary }]}>
            搜索并进入任意贴吧
          </Text>
        </Pressable>

        {isLive ? (
          <>
            {accountSyncError ? (
              <View
                style={[
                  styles.warnStrip,
                  {
                    backgroundColor: palette.dangerSoft,
                    borderColor: palette.separator,
                  },
                ]}>
                <Ionicons
                  name="alert-circle-outline"
                  size={16}
                  color={palette.danger}
                />
                <Text style={[styles.warnText, { color: palette.danger }]}>
                  {accountSyncError}
                </Text>
              </View>
            ) : null}

            {!session.isLoggedIn || accountForums.length === 0 ? (
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.separator,
                  },
                ]}>
                <View
                  style={[
                    styles.emptyIcon,
                    { backgroundColor: palette.accentSoft },
                  ]}>
                  {accountSyncing ? (
                    <ActivityIndicator color={palette.accent} size="large" />
                  ) : (
                    <Ionicons
                      name="person-circle-outline"
                      size={36}
                      color={palette.accent}
                    />
                  )}
                </View>

                <Text style={[styles.emptyTitle, { color: palette.text }]}>
                  {accountSyncing
                    ? '正在同步你关注的贴吧...'
                    : session.isLoggedIn
                    ? '还没拉取到关注的贴吧'
                    : '登录百度账号同步关注吧'}
                </Text>

                <Text
                  style={[styles.emptyText, { color: palette.textSecondary }]}>
                  {session.isLoggedIn
                    ? '点击下方「重新同步」，若登录态已过期可点「重新登录」。'
                    : '登录后会自动拉取你百度账号关注的全部贴吧、等级与今日签到状态。'}
                </Text>

                <View style={styles.emptyBtnRow}>
                  <Pressable
                    onPress={() => router.push('/login')}
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: palette.accent },
                    ]}>
                    <Text style={styles.primaryBtnText}>
                      {session.isLoggedIn ? '重新登录' : '登录百度账号'}
                    </Text>
                  </Pressable>
                  {session.isLoggedIn && (
                    <Pressable
                      onPress={syncAccountForums}
                      style={[
                        styles.primaryBtn,
                        { backgroundColor: palette.accentSoft },
                      ]}>
                      <Text
                        style={[
                          styles.primaryBtnText,
                          { color: palette.accent },
                        ]}>
                        重新同步
                      </Text>
                    </Pressable>
                  )}
                </View>
              </View>
            ) : (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: palette.text }]}>
                    我关注的吧
                  </Text>
                  <Text
                    style={[
                      styles.sectionMeta,
                      { color: palette.textTertiary },
                    ]}>
                    共 {accountForums.length} 个 · 下拉刷新
                  </Text>
                </View>

                <View style={styles.grid}>
                  {accountForums.map((forum) => (
                    <Pressable
                      key={forum.id}
                      onPress={() =>
                        router.push({
                          pathname: '/forum/[id]',
                          params: { id: forum.id },
                        })
                      }
                      style={({ pressed }) => [
                        styles.forumCard,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.separator,
                          transform: [{ scale: pressed ? 0.985 : 1 }],
                        },
                      ]}>
                      <View style={styles.forumCardRow}>
                        <ForumAvatar
                          char={forum.avatarChar}
                          bg={forum.avatarBg}
                          uri={forum.avatarUrl}
                          size={34}
                          rounded={10}
                        />
                        <View style={styles.forumCardInfo}>
                          <Text
                            numberOfLines={1}
                            style={[
                              styles.forumName,
                              {
                                color: palette.text,
                                fontSize: 15 * fontMultiplier,
                              },
                            ]}>
                            {forum.name}吧
                          </Text>
                          <View style={styles.forumMetaRow}>
                            {forum.userLevel > 0 ? (
                              <LevelBadge level={forum.userLevel} />
                            ) : (
                              <Text
                                style={[
                                  styles.streakText,
                                  { color: palette.textTertiary },
                                ]}>
                                已关注
                              </Text>
                            )}
                            <View
                              style={[
                                styles.miniSignBtn,
                                {
                                  backgroundColor: forum.isSignedInToday
                                    ? palette.successSoft
                                    : palette.inputBg,
                                },
                              ]}>
                              <Text
                                style={[
                                  styles.miniSignText,
                                  {
                                    color: forum.isSignedInToday
                                      ? palette.success
                                      : palette.textSecondary,
                                  },
                                ]}>
                                {forum.isSignedInToday ? '已签' : '未签'}
                              </Text>
                            </View>
                          </View>
                        </View>
                      </View>
                    </Pressable>
                  ))}
                </View>
              </>
            )}

            {/* Extra manually pinned forums (if user starred any via Search) */}
            {savedLiveKeywords.length > 0 && (
              <>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: palette.text }]}>
                    我收藏的其他吧
                  </Text>
                  <Text
                    style={[
                      styles.sectionMeta,
                      { color: palette.textTertiary },
                    ]}>
                    长按移除
                  </Text>
                </View>
                <View style={styles.chipWrap}>
                  {savedLiveKeywords.map((kw) => (
                    <Pressable
                      key={kw}
                      onPress={() =>
                        router.push({
                          pathname: '/forum/[id]',
                          params: { id: `live-kw-${kw}` },
                        })
                      }
                      onLongPress={() => toggleSavedLiveKeyword(kw)}
                      style={[
                        styles.savedChip,
                        {
                          backgroundColor: palette.surface,
                          borderColor: palette.separator,
                        },
                      ]}>
                      <Text
                        style={{
                          color: palette.text,
                          fontSize: 13.5,
                          fontWeight: '600',
                        }}>
                        {kw}吧
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            )}
          </>
        ) : (
          <>
            <DemoBanner />

            <View
              style={[
                styles.signCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.separator,
                },
              ]}>
              <View style={styles.signInfo}>
                <View
                  style={[
                    styles.signIconWrap,
                    {
                      backgroundColor:
                        unsignedCount > 0
                          ? palette.accentSoft
                          : palette.successSoft,
                    },
                  ]}>
                  <Ionicons
                    name={
                      unsignedCount > 0
                        ? 'calendar-outline'
                        : 'checkmark-circle'
                    }
                    size={22}
                    color={
                      unsignedCount > 0 ? palette.accent : palette.success
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.signTitle,
                      { color: palette.text, fontSize: 15 * fontMultiplier },
                    ]}>
                    {unsignedCount > 0
                      ? `还有 ${unsignedCount} 个吧未签到`
                      : '今日签到已全部完成'}
                  </Text>
                  <Text
                    style={[styles.signSub, { color: palette.textSecondary }]}>
                    {signToast ?? `共关注 ${followedDemoForums.length} 个贴吧`}
                  </Text>
                </View>
              </View>

              <Pressable
                onPress={handleSignAll}
                style={({ pressed }) => [
                  styles.signAllBtn,
                  {
                    backgroundColor:
                      unsignedCount > 0 ? palette.accent : palette.successSoft,
                    opacity: pressed ? 0.82 : 1,
                  },
                ]}>
                <Text
                  style={[
                    styles.signAllText,
                    {
                      color: unsignedCount > 0 ? '#FFFFFF' : palette.success,
                    },
                  ]}>
                  {unsignedCount > 0 ? '一键签到' : '已签满'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: palette.text }]}>
                关注的贴吧
              </Text>
              <Text
                style={[styles.sectionMeta, { color: palette.textTertiary }]}>
                {followedDemoForums.length} 个
              </Text>
            </View>

            <View style={styles.grid}>
              {followedDemoForums.map((forum) => (
                <Pressable
                  key={forum.id}
                  onPress={() =>
                    router.push({
                      pathname: '/forum/[id]',
                      params: { id: forum.id },
                    })
                  }
                  style={({ pressed }) => [
                    styles.forumCard,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.separator,
                      transform: [{ scale: pressed ? 0.985 : 1 }],
                    },
                  ]}>
                  <View style={styles.forumCardRow}>
                    <ForumAvatar
                      char={forum.avatarChar}
                      bg={forum.avatarBg}
                      uri={forum.avatarUrl}
                      size={34}
                      rounded={10}
                    />
                    <View style={styles.forumCardInfo}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.forumName,
                          { color: palette.text, fontSize: 15 * fontMultiplier },
                        ]}>
                        {forum.name}吧
                      </Text>
                      <View style={styles.forumMetaRow}>
                        <LevelBadge level={forum.userLevel} />
                        <Pressable
                          hitSlop={8}
                          onPress={() => toggleSignIn(forum.id)}
                          style={[
                            styles.miniSignBtn,
                            {
                              backgroundColor: forum.isSignedInToday
                                ? palette.successSoft
                                : palette.accentSoft,
                            },
                          ]}>
                          <Text
                            style={[
                              styles.miniSignText,
                              {
                                color: forum.isSignedInToday
                                  ? palette.success
                                  : palette.accent,
                              },
                            ]}>
                            {forum.isSignedInToday ? '已签' : '签到'}
                          </Text>
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          </>
        )}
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
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerBtns: {
    flexDirection: 'row',
    gap: 8,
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
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 13,
    height: 40,
    borderRadius: 12,
  },
  searchPlaceholder: {
    fontSize: 14.5,
    flex: 1,
  },
  warnStrip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: RADIUS.control,
    borderWidth: StyleSheet.hairlineWidth,
  },
  warnText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 17,
  },
  emptyCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    paddingVertical: 38,
    paddingHorizontal: 24,
    gap: 12,
    marginTop: 6,
  },
  emptyIcon: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    fontSize: 17.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptyText: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  emptyBtnRow: {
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
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: 2,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  sectionMeta: {
    fontSize: 12,
    fontWeight: '500',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 8,
  },
  forumCard: {
    width: '48.6%',
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  forumCardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  forumCardInfo: {
    flex: 1,
    gap: 4,
    minWidth: 0,
  },
  miniSignBtn: {
    paddingHorizontal: 6.5,
    paddingVertical: 2,
    borderRadius: RADIUS.pill,
  },
  miniSignText: {
    fontSize: 11,
    fontWeight: '700',
  },
  forumName: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  forumMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  streakText: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  savedChip: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  signCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  signInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  signIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signTitle: {
    fontWeight: '700',
  },
  signSub: {
    fontSize: 12,
    marginTop: 2,
  },
  signAllBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  signAllText: {
    fontSize: 13,
    fontWeight: '700',
  },
});
