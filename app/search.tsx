import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ForumAvatar } from '@/components/ForumBadge';
import { ThreadCard } from '@/components/ThreadCard';
import { HOT_SEARCH_KEYWORDS } from '@/data/mockTieba';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

export default function SearchScreen() {
  const {
    palette,
    settings,
    forums,
    threads,
    savedLiveKeywords,
    toggleSavedLiveKeyword,
  } = useApp();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState('');

  const trimmed = query.trim();
  const lower = trimmed.toLowerCase();
  const isLive = settings.dataSource === 'live';

  const matchedForums = useMemo(() => {
    if (!lower) return [];
    return forums.filter(
      (f) =>
        f.name.toLowerCase().includes(lower) ||
        f.slogan.toLowerCase().includes(lower) ||
        f.category.toLowerCase().includes(lower)
    );
  }, [forums, lower]);

  const matchedThreads = useMemo(() => {
    if (!lower) return [];
    return threads.filter(
      (t) =>
        t.title.toLowerCase().includes(lower) ||
        t.content.toLowerCase().includes(lower) ||
        t.forumName.toLowerCase().includes(lower) ||
        t.tags?.some((tag) => tag.toLowerCase().includes(lower))
    );
  }, [threads, lower]);

  const goLiveForum = (kw: string) => {
    const clean = kw.replace(/吧$/, '').trim();
    if (!clean) return;
    router.push({
      pathname: '/forum/[id]',
      params: { id: `live-kw-${clean}` },
    });
  };

  const quickChips = isLive ? savedLiveKeywords : HOT_SEARCH_KEYWORDS;

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      <View
        style={[
          styles.searchHeader,
          {
            paddingTop: Math.max(insets.top, 12) + 4,
            backgroundColor: palette.surface,
            borderBottomColor: palette.separator,
          },
        ]}>
        <View style={[styles.inputWrap, { backgroundColor: palette.inputBg }]}>
          <Ionicons name="search" size={17} color={palette.textTertiary} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            autoFocus
            placeholder={
              isLive
                ? '输入贴吧名或关键词直连百度贴吧'
                : '搜索贴吧、帖子或关键词'
            }
            placeholderTextColor={palette.textTertiary}
            style={[styles.input, { color: palette.text }]}
            returnKeyType="search"
            onSubmitEditing={() => {
              if (trimmed) goLiveForum(trimmed);
            }}
          />
          {query.length > 0 && (
            <Pressable onPress={() => setQuery('')} hitSlop={8}>
              <Ionicons
                name="close-circle"
                size={18}
                color={palette.textTertiary}
              />
            </Pressable>
          )}
        </View>

        <Pressable onPress={() => router.back()} hitSlop={10}>
          <Text style={[styles.cancelText, { color: palette.accent }]}>
            取消
          </Text>
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled">
        {!trimmed ? (
          <View style={styles.hotSection}>
            <Text style={[styles.sectionTitle, { color: palette.text }]}>
              {isLive ? '一键直达实时贴吧' : '热门搜索'}
            </Text>
            <View style={styles.hotWrap}>
              {quickChips.map((kw) => (
                <Pressable
                  key={kw}
                  onPress={() => (isLive ? goLiveForum(kw) : setQuery(kw))}
                  style={[
                    styles.hotChip,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.separator,
                    },
                  ]}>
                  <Text style={[styles.hotChipText, { color: palette.text }]}>
                    {isLive ? `${kw}吧` : kw}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <View style={styles.results}>
            {/* Real-time direct actions */}
            <View
              style={[
                styles.groupCard,
                {
                  backgroundColor: palette.surface,
                  borderColor: palette.separator,
                },
              ]}>
              <Pressable
                onPress={() => goLiveForum(trimmed)}
                style={styles.liveRow}>
                <View
                  style={[
                    styles.liveIcon,
                    { backgroundColor: palette.accentSoft },
                  ]}>
                  <Ionicons
                    name="enter-outline"
                    size={20}
                    color={palette.accent}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.forumName, { color: palette.text }]}>
                    进入「{trimmed.replace(/吧$/, '')}吧」
                  </Text>
                  <Text
                    style={{
                      color: palette.textSecondary,
                      fontSize: 12,
                      marginTop: 2,
                    }}>
                    实时拉取该吧资料、置顶/精华与最新帖子（纯原生卡片）
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    toggleSavedLiveKeyword(trimmed.replace(/吧$/, ''))
                  }
                  hitSlop={8}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 6,
                    borderRadius: RADIUS.pill,
                    backgroundColor: savedLiveKeywords.includes(
                      trimmed.replace(/吧$/, '')
                    )
                      ? palette.successSoft
                      : palette.accentSoft,
                  }}>
                  <Text
                    style={{
                      fontSize: 12.5,
                      fontWeight: '700',
                      color: savedLiveKeywords.includes(
                        trimmed.replace(/吧$/, '')
                      )
                        ? palette.success
                        : palette.accent,
                    }}>
                    {savedLiveKeywords.includes(trimmed.replace(/吧$/, ''))
                      ? '已关注'
                      : '+ 关注'}
                  </Text>
                </Pressable>
              </Pressable>
            </View>

            {/* Local matches when in demo mode */}
            {!isLive && matchedForums.length > 0 && (
              <View style={{ gap: 8 }}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  本地演示贴吧
                </Text>
                <View
                  style={[
                    styles.groupCard,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.separator,
                    },
                  ]}>
                  {matchedForums.map((forum, idx) => (
                    <Pressable
                      key={forum.id}
                      onPress={() =>
                        router.push({
                          pathname: '/forum/[id]',
                          params: { id: forum.id },
                        })
                      }
                      style={[
                        styles.forumRow,
                        idx > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: palette.separator,
                        },
                      ]}>
                      <ForumAvatar
                        char={forum.avatarChar}
                        bg={forum.avatarBg}
                        size={38}
                      />
                      <View style={{ flex: 1 }}>
                        <Text
                          style={[styles.forumName, { color: palette.text }]}>
                          {forum.name}吧
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={{
                            color: palette.textSecondary,
                            fontSize: 12,
                          }}>
                          {forum.slogan}
                        </Text>
                      </View>
                      <Ionicons
                        name="chevron-forward"
                        size={16}
                        color={palette.textTertiary}
                      />
                    </Pressable>
                  ))}
                </View>
              </View>
            )}

            {!isLive && matchedThreads.length > 0 && (
              <View style={{ gap: 10 }}>
                <Text style={[styles.sectionTitle, { color: palette.text }]}>
                  本地演示帖子 ({matchedThreads.length})
                </Text>
                {matchedThreads.map((t) => (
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
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 11,
  },
  input: {
    flex: 1,
    fontSize: 15,
    paddingVertical: 0,
  },
  cancelText: {
    fontSize: 15.5,
    fontWeight: '600',
  },
  content: {
    padding: 16,
    gap: 16,
  },
  hotSection: {
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  hotWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 9,
  },
  hotChip: {
    paddingHorizontal: 13,
    paddingVertical: 7.5,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  hotChipText: {
    fontSize: 13.5,
    fontWeight: '500',
  },
  results: {
    gap: 18,
  },
  groupCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  liveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
  },
  liveIcon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forumRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    padding: 13,
  },
  forumName: {
    fontSize: 15,
    fontWeight: '700',
  },
});
