import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from 'expo-glass-effect';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ComposeModal } from '@/components/ComposeModal';
import { ForumAvatar, LevelBadge } from '@/components/ForumBadge';
import { ImageViewerModal } from '@/components/ImageViewerModal';
import { LiveForumView } from '@/components/LiveForumView';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ThreadCard } from '@/components/ThreadCard';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';
import type { TiebaMedia } from '@/types/tieba';

type ForumTab = 'all' | 'elite' | 'pinned';

const USE_NATIVE_LIQUID_GLASS =
  isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

export default function ForumDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rawId = typeof id === 'string' ? id : '';

  if (rawId.startsWith('live-kw-')) {
    return (
      <LiveForumView
        mode="forum"
        keyword={decodeURIComponent(rawId.slice('live-kw-'.length))}
      />
    );
  }
  if (rawId.startsWith('live-search-')) {
    return (
      <LiveForumView
        mode="search"
        keyword={decodeURIComponent(rawId.slice('live-search-'.length))}
      />
    );
  }

  return <DemoForumDetailScreen id={rawId} />;
}

function DemoForumDetailScreen({ id }: { id: string }) {
  const {
    palette,
    forums,
    threads,
    toggleFollowForum,
    toggleSignIn,
    triggerHaptic,
  } = useApp();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<ForumTab>('all');
  const [composeVisible, setComposeVisible] = useState(false);
  const [viewer, setViewer] = useState<{
    visible: boolean;
    media: TiebaMedia[];
    index: number;
  }>({ visible: false, media: [], index: 0 });

  const forum = forums.find((f) => f.id === id);

  const forumThreads = useMemo(() => {
    const list = threads.filter((t) => t.forumId === id);
    const filtered = list.filter((t) => {
      if (tab === 'elite') return Boolean(t.isElite);
      if (tab === 'pinned') return Boolean(t.isPinned);
      return true;
    });
    return [...filtered].sort((a, b) => {
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
        return a.isPinned ? -1 : 1;
      }
      return 0;
    });
  }, [threads, id, tab]);

  if (!forum) {
    return (
      <View
        style={[
          styles.emptyScreen,
          { backgroundColor: palette.background },
        ]}>
        <Text style={{ color: palette.textSecondary, fontSize: 15 }}>
          没有找到这个贴吧
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backPill, { backgroundColor: palette.accent }]}>
          <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>返回</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      {/* Sticky iOS Header */}
      <View
        style={[
          styles.topBar,
          {
            paddingTop: Math.max(insets.top, 12),
            backgroundColor: palette.headerBg,
            borderBottomColor: palette.separator,
          },
        ]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.backBtn}>
          <Ionicons name="chevron-back" size={24} color={palette.accent} />
          <Text style={[styles.backLabel, { color: palette.accent }]}>返回</Text>
        </Pressable>

        <Text
          numberOfLines={1}
          style={[styles.topTitle, { color: palette.text }]}>
          {forum.name}吧
        </Text>

        <Pressable
          onPress={() => router.push('/search')}
          hitSlop={10}
          style={styles.rightBtn}>
          <Ionicons name="search" size={20} color={palette.accent} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 24) + 84 },
        ]}
        showsVerticalScrollIndicator={false}>
        {/* Forum Hero Card */}
        <View
          style={[
            styles.heroCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          <View style={styles.heroTop}>
            <ForumAvatar
              char={forum.avatarChar}
              bg={forum.avatarBg}
              size={58}
            />
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.nameRow}>
                <Text style={[styles.heroName, { color: palette.text }]}>
                  {forum.name}吧
                </Text>
                <LevelBadge level={forum.userLevel} />
              </View>
              <Text
                style={[styles.heroStats, { color: palette.textSecondary }]}>
                关注 {forum.membersCount} · 帖子 {forum.postsCount}
              </Text>
              <Text
                style={[styles.heroMod, { color: palette.textTertiary }]}>
                吧务：{forum.moderators.join('、')}
              </Text>
            </View>
          </View>

          <Text style={[styles.slogan, { color: palette.textSecondary }]}>
            {forum.slogan}
          </Text>

          <View style={styles.heroActions}>
            <Pressable
              onPress={() => toggleFollowForum(forum.id)}
              style={[
                styles.heroBtn,
                {
                  backgroundColor: forum.isFollowed
                    ? palette.inputBg
                    : palette.accent,
                },
              ]}>
              <Ionicons
                name={forum.isFollowed ? 'checkmark' : 'add'}
                size={16}
                color={forum.isFollowed ? palette.text : '#FFFFFF'}
              />
              <Text
                style={[
                  styles.heroBtnText,
                  { color: forum.isFollowed ? palette.text : '#FFFFFF' },
                ]}>
                {forum.isFollowed ? '已关注' : '关注本吧'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => toggleSignIn(forum.id)}
              style={[
                styles.heroBtn,
                {
                  backgroundColor: forum.isSignedInToday
                    ? palette.successSoft
                    : palette.accentSoft,
                },
              ]}>
              <Ionicons
                name={
                  forum.isSignedInToday
                    ? 'checkmark-circle'
                    : 'calendar-outline'
                }
                size={16}
                color={
                  forum.isSignedInToday ? palette.success : palette.accent
                }
              />
              <Text
                style={[
                  styles.heroBtnText,
                  {
                    color: forum.isSignedInToday
                      ? palette.success
                      : palette.accent,
                  },
                ]}>
                {forum.isSignedInToday
                  ? `已连签 ${forum.signStreak} 天`
                  : '签到'}
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Segmented Control */}
        <SegmentedControl<ForumTab>
          value={tab}
          onChange={setTab}
          options={[
            { key: 'all', label: '全部帖子' },
            { key: 'elite', label: '精华' },
            { key: 'pinned', label: '置顶' },
          ]}
        />

        {/* Thread List */}
        {forumThreads.length === 0 ? (
          <View style={styles.emptyList}>
            <Ionicons
              name="document-text-outline"
              size={32}
              color={palette.textTertiary}
            />
            <Text style={{ color: palette.textSecondary, fontSize: 14 }}>
              当前筛选下暂无帖子，点击右下角可以试发一帖
            </Text>
          </View>
        ) : (
          <View style={styles.feed}>
            {forumThreads.map((thread) => (
              <ThreadCard
                key={thread.id}
                thread={thread}
                hideForumName
                onPress={() =>
                  router.push({
                    pathname: '/thread/[id]',
                    params: { id: thread.id },
                  })
                }
                onPressMedia={(media, index) =>
                  setViewer({ visible: true, media, index })
                }
              />
            ))}
          </View>
        )}
      </ScrollView>

      {/* Floating Liquid Glass Compose Button */}
      {USE_NATIVE_LIQUID_GLASS ? (
        <GlassView
          glassEffectStyle="regular"
          isInteractive
          colorScheme={palette.isDark ? 'dark' : 'light'}
          style={[
            styles.nativeFabGlass,
            {
              bottom:
                Math.max(insets.bottom, 18) + (Platform.OS === 'ios' ? 4 : 8),
            },
          ]}>
          <Pressable
            onPress={() => {
              triggerHaptic('light');
              setComposeVisible(true);
            }}
            style={styles.nativeFabInner}>
            <Ionicons name="create-outline" size={20} color={palette.accent} />
            <Text style={[styles.fabText, { color: palette.accent }]}>发帖</Text>
          </Pressable>
        </GlassView>
      ) : (
        <Pressable
          onPress={() => {
            triggerHaptic('light');
            setComposeVisible(true);
          }}
          style={({ pressed }) => [
            styles.fabShadow,
            {
              bottom:
                Math.max(insets.bottom, 18) + (Platform.OS === 'ios' ? 4 : 8),
              shadowOpacity: palette.isDark ? 0.5 : 0.16,
              transform: [{ scale: pressed ? 0.94 : 1 }],
            },
          ]}>
          <View
            style={[
              styles.fabGlass,
              {
                backgroundColor: palette.isDark
                  ? 'rgba(38, 38, 44, 0.56)'
                  : 'rgba(255, 255, 255, 0.64)',
                borderColor: palette.isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(15, 23, 42, 0.09)',
              },
              Platform.OS === 'web'
                ? ({
                    backdropFilter: 'blur(26px) saturate(190%)',
                    WebkitBackdropFilter: 'blur(26px) saturate(190%)',
                    boxShadow: palette.isDark
                      ? '0 10px 26px rgba(0, 0, 0, 0.48)'
                      : '0 8px 24px rgba(15, 23, 42, 0.12)',
                  } as unknown as ViewStyle)
                : undefined,
            ]}>
            {Platform.OS !== 'android' ? (
              <BlurView
                intensity={palette.isDark ? 72 : 84}
                tint={palette.blurTint}
                style={StyleSheet.absoluteFill}
              />
            ) : (
              <View
                style={[
                  StyleSheet.absoluteFill,
                  {
                    backgroundColor: palette.isDark
                      ? 'rgba(28, 28, 32, 0.92)'
                      : 'rgba(250, 250, 252, 0.94)',
                  },
                ]}
              />
            )}
            <View
              pointerEvents="none"
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: palette.isDark
                    ? 'rgba(10, 132, 255, 0.14)'
                    : 'rgba(0, 122, 255, 0.07)',
                },
              ]}
            />
            <Ionicons name="create-outline" size={20} color={palette.accent} />
            <Text style={[styles.fabText, { color: palette.accent }]}>发帖</Text>
          </View>
        </Pressable>
      )}

      <ComposeModal
        visible={composeVisible}
        forum={forum}
        onClose={() => setComposeVisible(false)}
      />

      <ImageViewerModal
        visible={viewer.visible}
        mediaList={viewer.media}
        initialIndex={viewer.index}
        onClose={() => setViewer((v) => ({ ...v, visible: false }))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  emptyScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 14,
  },
  backPill: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: RADIUS.pill,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 70,
  },
  backLabel: {
    fontSize: 16,
    fontWeight: '500',
    marginLeft: -2,
  },
  topTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  rightBtn: {
    minWidth: 70,
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  content: {
    padding: 16,
    gap: 14,
  },
  heroCard: {
    borderRadius: RADIUS.card,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  heroName: {
    fontSize: 21,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  heroStats: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  heroMod: {
    fontSize: 11.5,
  },
  slogan: {
    fontSize: 13.5,
    lineHeight: 19,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 10,
  },
  heroBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
  },
  heroBtnText: {
    fontSize: 14,
    fontWeight: '700',
  },
  feed: {
    gap: 12,
  },
  emptyList: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  nativeFabGlass: {
    position: 'absolute',
    right: 18,
    borderRadius: RADIUS.pill,
  },
  nativeFabInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 19,
    paddingVertical: 12,
  },
  fabShadow: {
    position: 'absolute',
    right: 18,
    borderRadius: RADIUS.pill,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 16,
    elevation: 10,
  },
  fabGlass: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 19,
    paddingVertical: 12,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    position: 'relative',
  },
  fabText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
