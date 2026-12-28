import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ThreadCard } from '@/components/ThreadCard';
import { useApp } from '@/store/AppContext';

export default function CollectionScreen() {
  const { mode } = useLocalSearchParams<{ mode?: string }>();
  const {
    palette,
    threads,
    bookmarkedThreadIds,
    historyThreadIds,
    myThreadIds,
    clearHistory,
  } = useApp();
  const insets = useSafeAreaInsets();

  const resolvedMode =
    mode === 'history' ? 'history' : mode === 'posts' ? 'posts' : 'bookmarks';

  const title =
    resolvedMode === 'history'
      ? '浏览历史'
      : resolvedMode === 'posts'
      ? '我的发布'
      : '我的收藏';

  const ids =
    resolvedMode === 'history'
      ? historyThreadIds
      : resolvedMode === 'posts'
      ? myThreadIds
      : bookmarkedThreadIds;

  const list = ids
    .map((tid) => threads.find((t) => t.id === tid))
    .filter((t): t is NonNullable<typeof t> => Boolean(t));

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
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

        <Text style={[styles.topTitle, { color: palette.text }]}>{title}</Text>

        <View style={styles.rightBtn}>
          {resolvedMode === 'history' && list.length > 0 && (
            <Pressable onPress={clearHistory} hitSlop={8}>
              <Text style={{ color: palette.danger, fontSize: 14, fontWeight: '600' }}>
                清空
              </Text>
            </Pressable>
          )}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: Math.max(insets.bottom, 20) + 12 },
        ]}>
        {list.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Ionicons
              name={
                resolvedMode === 'history'
                  ? 'time-outline'
                  : resolvedMode === 'posts'
                  ? 'create-outline'
                  : 'bookmark-outline'
              }
              size={36}
              color={palette.textTertiary}
            />
            <Text style={[styles.emptyText, { color: palette.textSecondary }]}>
              {resolvedMode === 'history'
                ? '还没有浏览记录'
                : resolvedMode === 'posts'
                ? '你还没有发布过演示帖子，进任意贴吧点右下角「发帖」试试'
                : '还没有收藏任何帖子'}
            </Text>
          </View>
        ) : (
          list.map((t) => (
            <ThreadCard
              key={t.id}
              thread={t}
              onPress={() =>
                router.push({
                  pathname: '/thread/[id]',
                  params: { id: t.id },
                })
              }
            />
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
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
  },
  rightBtn: {
    minWidth: 70,
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 70,
    gap: 12,
    paddingHorizontal: 28,
  },
  emptyText: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
