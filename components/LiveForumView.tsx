import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from 'expo-glass-effect';
import { router } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ForumAvatar } from '@/components/ForumBadge';
import { ImageViewerModal } from '@/components/ImageViewerModal';
import { LiveComposeModal } from '@/components/LiveComposeModal';
import { SegmentedControl } from '@/components/SegmentedControl';
import { ThreadCard } from '@/components/ThreadCard';
import { saveThreadPreview } from '@/lib/threadPreviewCache';
import { fetchLiveForum, TiebaApiError } from '@/services/tiebaApi';
import {
  type LiveWriteResult,
  submitLiveThread,
} from '@/services/tiebaWriteService';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';
import type { TiebaForum, TiebaMedia, TiebaThread } from '@/types/tieba';

const USE_NATIVE_LIQUID_GLASS =
  isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

type FilterTab = 'all' | 'elite' | 'pinned';

interface LiveForumViewProps {
  mode: 'forum' | 'search';
  keyword: string;
}

export function LiveForumView({ keyword }: LiveForumViewProps) {
  const {
    palette,
    savedLiveKeywords,
    toggleSavedLiveKeyword,
    updateForumAvatar,
    triggerHaptic,
    session,
  } = useApp();
  const insets = useSafeAreaInsets();

  const [tab, setTab] = useState<FilterTab>('all');
  const [page, setPage] = useState(1);
  const [forum, setForum] = useState<TiebaForum | null>(null);
  const [threads, setThreads] = useState<TiebaThread[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [composeVisible, setComposeVisible] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{
    visible: boolean;
    media: TiebaMedia[];
    index: number;
  }>({ visible: false, media: [], index: 0 });

  const loadingMoreRef = useRef(false);
  const cleanKw = keyword.replace(/吧$/, '').trim();
  const isSaved = savedLiveKeywords.includes(cleanKw);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1900);
  }, []);

  const handleSubmitThread = useCallback(
    async ({
      title,
      content,
    }: {
      title: string;
      content: string;
    }): Promise<LiveWriteResult> => {
      return submitLiveThread({
        forumId: forum?.numericId || '',
        forumName: forum?.name || cleanKw,
        title,
        content,
        nameShow: session.isLoggedIn ? session.displayName : '',
      });
    },
    [cleanKw, forum?.name, forum?.numericId, session.displayName, session.isLoggedIn]
  );

  const openCompose = () => {
    if (Platform.OS === 'web') {
      Alert.alert(
        '暂不支持网页预览发帖',
        '电脑浏览器预览无法直连百度贴吧发帖接口，请在 iPhone 的 Expo Go 中使用。'
      );
      return;
    }
    triggerHaptic('light');
    setComposeVisible(true);
  };

  const loadInitial = useCallback(
    async (isPull = false) => {
      if (Platform.OS === 'web') {
        setLoading(false);
        setRefreshing(false);
        setErrorMsg(
          '电脑浏览器预览因跨域限制无法直连百度贴吧接口，请在 iPhone 的 Expo Go 中打开实时看帖。'
        );
        return;
      }
      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      setLoadMoreError(null);
      setNeedsVerify(false);

      try {
        const res = await fetchLiveForum(cleanKw, 1);
        setForum(res.forum);
        if (res.forum.avatarUrl) {
          updateForumAvatar(res.forum.name, res.forum.avatarUrl);
        }
        setThreads(res.threads);
        setPage(1);
        setHasMore(res.hasMore);
      } catch (e) {
        if (e instanceof TiebaApiError) {
          setErrorMsg(e.message);
          setNeedsVerify(e.needsVerification);
        } else {
          setErrorMsg(
            e instanceof Error ? e.message : '网络请求失败，请稍后重试'
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [cleanKw, updateForumAvatar]
  );

  const loadMore = useCallback(async () => {
    if (
      Platform.OS === 'web' ||
      loading ||
      refreshing ||
      loadingMoreRef.current ||
      !hasMore
    ) {
      return;
    }
    const nextPage = page + 1;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const res = await fetchLiveForum(cleanKw, nextPage);
      setPage(nextPage);
      setHasMore(res.hasMore);
      setThreads((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        const merged = [...prev];
        res.threads.forEach((t) => {
          if (!seen.has(t.id)) {
            seen.add(t.id);
            merged.push(t);
          }
        });
        return merged;
      });
    } catch (e) {
      setLoadMoreError(
        e instanceof Error ? e.message : '加载更多失败，点此重试'
      );
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [cleanKw, hasMore, loading, page, refreshing]);

  useEffect(() => {
    loadInitial(false);
  }, [loadInitial]);

  const filteredThreads = useMemo(
    () =>
      threads.filter((t) => {
        if (tab === 'elite') return Boolean(t.isElite);
        if (tab === 'pinned') return Boolean(t.isPinned);
        return true;
      }),
    [threads, tab]
  );

  const renderHeader = () => (
    <View style={styles.headerBlock}>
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
            char={forum?.avatarChar ?? cleanKw.slice(0, 1)}
            bg={forum?.avatarBg ?? palette.accent}
            uri={forum?.avatarUrl}
            size={54}
          />
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={[styles.heroName, { color: palette.text }]}>
              {forum?.name ?? cleanKw}吧
            </Text>
            <Text style={[styles.heroStats, { color: palette.textSecondary }]}>
              {forum
                ? `关注 ${forum.membersCount} · 帖子 ${forum.postsCount}`
                : '正在从百度贴吧获取实时信息...'}
            </Text>
          </View>
          <Pressable
            onPress={() => toggleSavedLiveKeyword(cleanKw)}
            style={[
              styles.favBtn,
              {
                backgroundColor: isSaved
                  ? palette.goldSoft
                  : palette.accentSoft,
              },
            ]}>
            <Text
              style={{
                fontSize: 12.5,
                fontWeight: '700',
                color: isSaved ? palette.gold : palette.accent,
              }}>
              {isSaved ? '已收藏' : '+ 收藏'}
            </Text>
          </Pressable>
        </View>
        {forum?.slogan ? (
          <Text style={[styles.slogan, { color: palette.textSecondary }]}>
            {forum.slogan}
          </Text>
        ) : null}
      </View>

      <SegmentedControl<FilterTab>
        value={tab}
        onChange={setTab}
        options={[
          { key: 'all', label: `全部 (${threads.length})` },
          { key: 'elite', label: '精华' },
          { key: 'pinned', label: '置顶' },
        ]}
      />
    </View>
  );

  const renderFooter = () => {
    if (threads.length === 0) return null;
    if (loadingMore) {
      return (
        <View style={styles.footerWrap}>
          <ActivityIndicator size="small" color={palette.accent} />
          <Text style={[styles.footerText, { color: palette.textTertiary }]}>
            正在加载更多帖子...
          </Text>
        </View>
      );
    }
    if (loadMoreError) {
      return (
        <Pressable onPress={loadMore} style={styles.footerWrap}>
          <Text style={[styles.footerText, { color: palette.danger }]}>
            {loadMoreError}（点此重试）
          </Text>
        </Pressable>
      );
    }
    if (hasMore) {
      return (
        <Pressable onPress={loadMore} style={styles.footerWrap}>
          <Text style={[styles.footerText, { color: palette.accent }]}>
            继续上滑加载更多帖子
          </Text>
        </Pressable>
      );
    }
    return (
      <View style={styles.footerWrap}>
        <Text style={[styles.footerText, { color: palette.textTertiary }]}>
          — 已加载全部帖子 —
        </Text>
      </View>
    );
  };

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

        <Text
          numberOfLines={1}
          style={[styles.topTitle, { color: palette.text }]}>
          {cleanKw}吧
        </Text>

        <View style={styles.rightBtns}>
          <Pressable
            onPress={() => toggleSavedLiveKeyword(cleanKw)}
            hitSlop={8}>
            <Ionicons
              name={isSaved ? 'star' : 'star-outline'}
              size={20}
              color={isSaved ? palette.gold : palette.accent}
            />
          </Pressable>
          <Pressable onPress={() => loadInitial(true)} hitSlop={8}>
            <Ionicons name="refresh" size={19} color={palette.accent} />
          </Pressable>
        </View>
      </View>

      {loading && threads.length === 0 ? (
        <View style={styles.stateCard}>
          <ActivityIndicator color={palette.accent} size="large" />
          <Text style={[styles.stateText, { color: palette.textSecondary }]}>
            正在联网读取「{cleanKw}吧」实时帖子...
          </Text>
        </View>
      ) : errorMsg && threads.length === 0 ? (
        <View style={styles.errorWrap}>
          {renderHeader()}
          <View
            style={[
              styles.noticeCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            <Ionicons
              name={
                needsVerify
                  ? 'shield-checkmark-outline'
                  : 'cloud-offline-outline'
              }
              size={34}
              color={needsVerify ? palette.warning : palette.accent}
            />
            <Text style={[styles.noticeTitle, { color: palette.text }]}>
              {needsVerify ? '百度贴吧要求验证或登录' : '暂未获取到帖子'}
            </Text>
            <Text style={[styles.stateText, { color: palette.textSecondary }]}>
              {errorMsg}
            </Text>
            <View style={styles.actionRow}>
              <Pressable
                onPress={() => loadInitial(false)}
                style={[
                  styles.primaryBtn,
                  { backgroundColor: palette.accent },
                ]}>
                <Text style={styles.primaryBtnText}>重试加载</Text>
              </Pressable>
              {needsVerify && (
                <Pressable
                  onPress={() => router.push('/login')}
                  style={[
                    styles.primaryBtn,
                    { backgroundColor: palette.accentSoft },
                  ]}>
                  <Text
                    style={[
                      styles.primaryBtnText,
                      { color: palette.accent },
                    ]}>
                    登录 / 验证
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      ) : (
        <FlatList
          data={filteredThreads}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ThreadCard
              thread={item}
              hideForumName
              onPress={() => {
                saveThreadPreview(item, forum?.avatarUrl, forum?.numericId);
                router.push({
                  pathname: '/thread/[id]',
                  params: { id: item.id },
                });
              }}
              onPressMedia={(media, index) =>
                setViewer({ visible: true, media, index })
              }
            />
          )}
          ListHeaderComponent={renderHeader}
          ListFooterComponent={renderFooter}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <Ionicons
                name="document-text-outline"
                size={30}
                color={palette.textTertiary}
              />
              <Text style={[styles.stateText, { color: palette.textSecondary }]}>
                当前筛选下没有帖子
              </Text>
            </View>
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.45}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: Math.max(insets.bottom, 24) + 84 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadInitial(true)}
              tintColor={palette.accent}
            />
          }
        />
      )}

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
          <Pressable onPress={openCompose} style={styles.nativeFabInner}>
            <Ionicons name="create-outline" size={20} color={palette.accent} />
            <Text style={[styles.fabText, { color: palette.accent }]}>发帖</Text>
          </Pressable>
        </GlassView>
      ) : (
        <Pressable
          onPress={openCompose}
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

      {toast ? (
        <View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            { bottom: Math.max(insets.bottom, 18) + 64 },
          ]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      <LiveComposeModal
        visible={composeVisible}
        forumName={forum?.name || cleanKw}
        forumId={forum?.numericId || ''}
        onClose={() => setComposeVisible(false)}
        onSubmit={handleSubmitThread}
        onSuccess={() => {
          showToast('发帖成功，正在刷新列表');
          setTimeout(() => {
            void loadInitial(true);
          }, 700);
        }}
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
    minWidth: 66,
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
  rightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 12,
    minWidth: 66,
    paddingRight: 6,
  },
  content: {
    padding: 16,
    gap: 12,
  },
  headerBlock: {
    gap: 12,
    marginBottom: 2,
  },
  errorWrap: {
    padding: 16,
    gap: 12,
  },
  heroCard: {
    borderRadius: RADIUS.card,
    padding: 15,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  heroTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  heroName: {
    fontSize: 20,
    fontWeight: '800',
  },
  heroStats: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  favBtn: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
  },
  slogan: {
    fontSize: 13,
    lineHeight: 19,
  },
  stateCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 48,
    gap: 10,
  },
  noticeCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  noticeTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    textAlign: 'center',
  },
  stateText: {
    fontSize: 13.5,
    lineHeight: 20,
    textAlign: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  footerWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 18,
  },
  footerText: {
    fontSize: 12.5,
    fontWeight: '500',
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
  toastWrap: {
    position: 'absolute',
    alignSelf: 'center',
    backgroundColor: 'rgba(28, 28, 30, 0.88)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
});
