import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from 'expo-glass-effect';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, {
  type ComponentRef,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmojiBar } from '@/components/EmojiBar';
import { ForumAvatar, LevelBadge } from '@/components/ForumBadge';
import { ImageViewerModal } from '@/components/ImageViewerModal';
import { MediaCard } from '@/components/MediaCard';
import { RichTiebaText } from '@/components/RichTiebaText';
import { SubReplySheet } from '@/components/SubReplySheet';
import {
  TiebaJsonBridge,
  type TiebaJsonBridgeHandle,
} from '@/components/TiebaJsonBridge';
import {
  type LiveWriteResult,
  submitLiveReply,
} from '@/services/tiebaWriteService';
import {
  getThreadPreview,
  updateThreadPreviewMeta,
} from '@/lib/threadPreviewCache';
import {
  buildGetPbDataPath,
  fetchLiveThread,
  type LiveThreadResult,
  parsePbDataJson,
  TiebaApiError,
} from '@/services/tiebaApi';
import { fetchPbPage } from '@/services/tiebaProtoClient';
import { useApp } from '@/store/AppContext';
import { formatCount, RADIUS } from '@/theme/palette';
import type { ThreadFloor, TiebaMedia } from '@/types/tieba';

const USE_NATIVE_LIQUID_GLASS =
  isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

interface LiveThreadViewProps {
  tid: string;
}

export function LiveThreadView({ tid }: LiveThreadViewProps) {
  const { palette, fontMultiplier, triggerHaptic, updateForumAvatar, session } =
    useApp();
  const insets = useSafeAreaInsets();
  const listRef = useRef<ComponentRef<typeof FlatList<ThreadFloor>>>(null);
  const bridgeRef = useRef<TiebaJsonBridgeHandle>(null);

  const [onlyLZ, setOnlyLZ] = useState(false);
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('asc');
  const [meta, setMeta] = useState<Omit<LiveThreadResult, 'floors'> | null>(
    () => getThreadPreview(tid)
  );
  const [floors, setFloors] = useState<ThreadFloor[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState<string | null>(null);
  const [needsVerify, setNeedsVerify] = useState(false);
  const [activeFloorId, setActiveFloorId] = useState<string | null>(null);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [showReplyEmoji, setShowReplyEmoji] = useState(false);
  const [sendingReply, setSendingReply] = useState(false);
  const [viewer, setViewer] = useState<{
    visible: boolean;
    media: TiebaMedia[];
    index: number;
  }>({ visible: false, media: [], index: 0 });

  const loadingMoreRef = useRef(false);
  const debugLogRef = useRef<string[]>([]);
  const prevTidRef = useRef(tid);
  const prevFilterRef = useRef({ onlyLZ, sortOrder });

  useEffect(() => {
    if (prevTidRef.current !== tid) {
      prevTidRef.current = tid;
      setMeta(getThreadPreview(tid));
      setFloors([]);
    }
  }, [tid]);

  const fetchPage = useCallback(
    async (
      targetPage: number,
      lzFlag: boolean,
      order: 'asc' | 'desc'
    ): Promise<LiveThreadResult> => {
      // 主通道：贴吧客户端 Protobuf 接口（c/f/pb/page?cmd=302001&format=protobuf），
      // 完整返回 30/30 楼层，彻底绕开 H5 getPbData 的 pn=1 截断 20 条缺陷。
      // 注意：倒序时服务端 r=1 仍按页号从早到晚分段，必须从最后一页往前翻（pn=9999 -> totalPage -> ... -> 1）。
      try {
        return await fetchPbPage({
          tid,
          page: targetPage,
          onlyLZ: lzFlag,
          sort: order === 'desc' ? 1 : 0,
          rn: 30,
        });
      } catch (protoErr) {
        if (protoErr instanceof TiebaApiError) {
          throw protoErr;
        }
        const protoMsg =
          protoErr instanceof Error ? protoErr.message : 'unknown';

        // 兜底：若 Protobuf 网络通道异常，才退回 H5 getPbData（仅正序）
        const h5Page = targetPage > 999 ? 1 : targetPage;
        const basePath = buildGetPbDataPath(tid, h5Page, lzFlag);
        if (Platform.OS !== 'web' && bridgeRef.current) {
          try {
            const json = await bridgeRef.current.fetchPath(basePath);
            const h5 = parsePbDataJson(json, tid, h5Page);
            return {
              ...h5,
              pageDebug: `[h5-fallback proto_err=${protoMsg}] ${h5.pageDebug}`,
            };
          } catch (err) {
            const msg = err instanceof Error ? err.message : '';
            if (msg === 'VERIFY_OR_LOGIN') {
              throw new TiebaApiError(
                '百度贴吧需要登录或完成安全验证后才能查看完整楼层',
                true
              );
            }
          }
        }
        const h5 = await fetchLiveThread(tid, h5Page, lzFlag);
        return {
          ...h5,
          pageDebug: `[h5-fallback proto_err=${protoMsg}] ${h5.pageDebug}`,
        };
      }
    },
    [tid]
  );

  const loadInitial = useCallback(
    async (lzFlag: boolean, order: 'asc' | 'desc', isPull = false) => {
      if (Platform.OS === 'web') {
        setLoading(false);
        setRefreshing(false);
        setErrorMsg(
          '电脑浏览器预览因跨域限制无法直连百度贴吧接口，请在 iPhone 的 Expo Go 中打开实时帖子。'
        );
        return;
      }

      if (isPull) setRefreshing(true);
      else setLoading(true);
      setErrorMsg(null);
      setLoadMoreError(null);
      setNeedsVerify(false);

      try {
        // 倒序直接传 9999，贴吧服务端会直接返回最后一页（最新楼层倒序排列）并返回真实 totalPage
        const reqPage = order === 'desc' ? 9999 : 1;
        const res = await fetchPage(reqPage, lzFlag, order);
        const { floors: firstFloors, ...rest } = res;
        const effectivePage =
          order === 'desc' ? Math.max(1, res.totalPage) : 1;
        const sortedFloors = [...firstFloors].sort((a, b) =>
          order === 'desc'
            ? b.floorNumber - a.floorNumber
            : a.floorNumber - b.floorNumber
        );
        debugLogRef.current = [res.pageDebug];
        if (rest.forumAvatarUrl && rest.forumName) {
          updateForumAvatar(rest.forumName, rest.forumAvatarUrl);
        }
        setMeta((prev) => {
          if (!prev || prev.tid !== rest.tid) {
            updateThreadPreviewMeta(rest);
            return rest;
          }

          // 参考官方贴吧/X：保留首帧已渲染并缓存好的头像、贴吧图标和首楼图片实例与 URL，
          // 避免仅因接口返回不同签名 token / CDN 参数导致图片卸载重绘闪一下。
          const keptMainAvatarUrl = prev.mainAvatarUrl || rest.mainAvatarUrl;
          const keptForumAvatarUrl = prev.forumAvatarUrl || rest.forumAvatarUrl;
          const keptMainContent =
            rest.mainContent && rest.mainContent !== rest.title
              ? rest.mainContent
              : prev.mainContent && prev.mainContent !== prev.title
              ? prev.mainContent
              : rest.mainContent;

          let mergedMedia = rest.mainMedia;
          if (prev.mainMedia.length > 0 && rest.mainMedia.length > 0) {
            const existing = prev.mainMedia;
            const reused = rest.mainMedia.map((item, idx) => {
              const prevItem = existing[idx];
              if (
                prevItem &&
                prevItem.type === 'image' &&
                prevItem.uri &&
                item.type === 'image' &&
                item.uri
              ) {
                return prevItem;
              }
              return item;
            });
            const sameRefs =
              reused.length === existing.length &&
              reused.every((it, idx) => it === existing[idx]);
            mergedMedia = sameRefs ? existing : reused;
          } else if (prev.mainMedia.length > 0 && rest.mainMedia.length === 0) {
            mergedMedia = prev.mainMedia;
          }

          const isDescMissingMain =
            order === 'desc' &&
            rest.mainContent === rest.title &&
            prev.mainContent !== prev.title;

          const next: Omit<LiveThreadResult, 'floors'> = isDescMissingMain
            ? {
                ...rest,
                forumAvatarUrl: keptForumAvatarUrl,
                mainAuthor: prev.mainAuthor,
                mainAvatarChar: prev.mainAvatarChar,
                mainAvatarBg: prev.mainAvatarBg,
                mainAvatarUrl: keptMainAvatarUrl,
                mainLevel: prev.mainLevel || rest.mainLevel,
                mainTime: prev.mainTime,
                mainContent: prev.mainContent,
                mainMedia: prev.mainMedia,
              }
            : {
                ...rest,
                forumAvatarUrl: keptForumAvatarUrl,
                mainAvatarUrl: keptMainAvatarUrl,
                mainContent: keptMainContent,
                mainMedia: mergedMedia,
              };

          const unchanged =
            prev.title === next.title &&
            prev.forumName === next.forumName &&
            prev.numericForumId === next.numericForumId &&
            prev.forumAvatarUrl === next.forumAvatarUrl &&
            prev.mainAuthor === next.mainAuthor &&
            prev.mainAvatarUrl === next.mainAvatarUrl &&
            prev.mainLevel === next.mainLevel &&
            prev.mainTime === next.mainTime &&
            prev.mainContent === next.mainContent &&
            prev.mainMedia === next.mainMedia &&
            prev.views === next.views &&
            prev.repliesCount === next.repliesCount;

          if (unchanged) {
            return prev;
          }
          updateThreadPreviewMeta(next);
          return next;
        });
        setFloors(sortedFloors);
        setPage(effectivePage);
        setHasMore(order === 'desc' ? effectivePage > 1 : res.hasMore);
        const filterChanged =
          prevFilterRef.current.onlyLZ !== lzFlag ||
          prevFilterRef.current.sortOrder !== order;
        prevFilterRef.current = { onlyLZ: lzFlag, sortOrder: order };
        if (!isPull && filterChanged) {
          listRef.current?.scrollToOffset({ offset: 0, animated: false });
        }
      } catch (e) {
        // 百度 pb/page 在楼主无其他回复时开启只看楼主会返回“贴子可能已被删除”
        if (lzFlag && e instanceof TiebaApiError && e.message.includes('删除')) {
          setFloors([]);
          setPage(1);
          setHasMore(false);
          setErrorMsg(null);
          return;
        }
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
    [fetchPage, updateForumAvatar]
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

    const nextPage = sortOrder === 'desc' ? page - 1 : page + 1;
    if (sortOrder === 'desc' && nextPage < 1) {
      setHasMore(false);
      return;
    }

    loadingMoreRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(null);

    try {
      const res = await fetchPage(nextPage, onlyLZ, sortOrder);
      debugLogRef.current = [...debugLogRef.current.slice(-5), res.pageDebug];
      setPage(nextPage);
      setHasMore(sortOrder === 'desc' ? nextPage > 1 : res.hasMore);
      setFloors((prev) => {
        const byFloor = new Map<number, ThreadFloor>();
        prev.forEach((f) => byFloor.set(f.floorNumber, f));
        res.floors.forEach((fl) => {
          if (!byFloor.has(fl.floorNumber)) {
            byFloor.set(fl.floorNumber, fl);
          }
        });
        return Array.from(byFloor.values()).sort((a, b) =>
          sortOrder === 'desc'
            ? b.floorNumber - a.floorNumber
            : a.floorNumber - b.floorNumber
        );
      });
    } catch (e) {
      setLoadMoreError(
        e instanceof Error ? e.message : '加载更多失败，点此重试'
      );
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [fetchPage, hasMore, loading, onlyLZ, page, refreshing, sortOrder]);

  useEffect(() => {
    loadInitial(onlyLZ, sortOrder);
  }, [onlyLZ, sortOrder, loadInitial]);

  const activeFloor = activeFloorId
    ? floors.find((fl) => fl.id === activeFloorId) ?? null
    : null;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 1900);
  }, []);

  const handleCopy = useCallback(
    async (text: string, label: string) => {
      try {
        await Clipboard.setStringAsync(text);
        triggerHaptic('light');
        showToast(`已复制${label}`);
      } catch {
        showToast('复制失败');
      }
    },
    [showToast, triggerHaptic]
  );

  const handleWriteFailure = useCallback(
    (res: LiveWriteResult, closeSheetFirst = false) => {
      if (res.needsInstall) {
        Alert.alert('需要安装新版清吧', res.message, [
          {
            text: '知道了',
            style: 'cancel',
            onPress: () => {
              if (closeSheetFirst) setActiveFloorId(null);
            },
          },
        ]);
        return;
      }
      if (res.needsLogin) {
        Alert.alert('需要登录百度账号', res.message, [
          { text: '取消', style: 'cancel' },
          {
            text: '去登录',
            onPress: () => {
              if (closeSheetFirst) setActiveFloorId(null);
              router.push('/login');
            },
          },
        ]);
        return;
      }
      if (res.needsVerify) {
        const officialUrl = `https://tieba.baidu.com/p/${tid}`;
        Alert.alert('需要安全验证', res.message, [
          { text: '取消', style: 'cancel' },
          {
            text: '去官方页确认',
            onPress: () => {
              if (closeSheetFirst) setActiveFloorId(null);
              void WebBrowser.openBrowserAsync(officialUrl);
            },
          },
        ]);
        return;
      }
      if (!closeSheetFirst) {
        Alert.alert('回复未成功', res.message || '请稍后重试');
      }
    },
    [tid]
  );

  const handleSendReply = useCallback(async () => {
    const trimmed = replyDraft.trim();
    if (!trimmed || sendingReply) return;
    if (Platform.OS === 'web') {
      Alert.alert(
        '暂不支持网页预览回帖',
        '电脑浏览器预览无法直连百度贴吧回帖接口，请在 iPhone 的 Expo Go 中使用。'
      );
      return;
    }
    if (!meta?.numericForumId) {
      Alert.alert('请稍候', '帖子所属贴吧信息尚未加载完成，请稍后再试。');
      return;
    }

    setSendingReply(true);
    try {
      const res = await submitLiveReply({
        tid,
        forumId: meta.numericForumId,
        forumName: meta.forumName,
        content: trimmed,
        nameShow: session.isLoggedIn ? session.displayName : '',
      });
      if (res.ok) {
        triggerHaptic('success');
        setReplyDraft('');
        setShowReplyEmoji(false);
        Keyboard.dismiss();
        showToast('回复成功，正在刷新楼层');
        setTimeout(() => {
          void loadInitial(onlyLZ, sortOrder, true);
        }, 700);
        return;
      }
      handleWriteFailure(res, false);
    } catch (e) {
      Alert.alert(
        '回复失败',
        e instanceof Error ? e.message : '网络请求异常，请稍后重试'
      );
    } finally {
      setSendingReply(false);
    }
  }, [
    handleWriteFailure,
    loadInitial,
    meta?.forumName,
    meta?.numericForumId,
    onlyLZ,
    replyDraft,
    sendingReply,
    session.displayName,
    session.isLoggedIn,
    showToast,
    sortOrder,
    tid,
    triggerHaptic,
  ]);

  const handleSendLiveSubReply = useCallback(
    async (
      text: string,
      replyTo?: { name: string; id?: string; userId?: string }
    ): Promise<LiveWriteResult> => {
      if (!activeFloor) {
        return { ok: false, message: '未找到要回复的楼层' };
      }
      if (!meta?.numericForumId) {
        return {
          ok: false,
          message: '帖子所属贴吧信息尚未加载完成，请稍后再试',
        };
      }

      const content = replyTo?.name ? `回复 ${replyTo.name}：${text}` : text;
      const res = await submitLiveReply({
        tid,
        forumId: meta.numericForumId,
        forumName: meta.forumName,
        content,
        nameShow: session.isLoggedIn ? session.displayName : '',
        postId: activeFloor.id,
        subPostId:
          replyTo?.id && /^\d+$/.test(replyTo.id) ? replyTo.id : undefined,
        replyUserId:
          replyTo?.userId && /^\d+$/.test(replyTo.userId)
            ? replyTo.userId
            : undefined,
      });

      if (res.ok) {
        triggerHaptic('success');
        showToast('回复成功，正在刷新楼层');
        setTimeout(() => {
          void loadInitial(onlyLZ, sortOrder, true);
        }, 700);
        return res;
      }

      handleWriteFailure(res, true);
      return res;
    },
    [
      activeFloor,
      handleWriteFailure,
      loadInitial,
      meta?.forumName,
      meta?.numericForumId,
      onlyLZ,
      session.displayName,
      session.isLoggedIn,
      showToast,
      sortOrder,
      tid,
      triggerHaptic,
    ]
  );

  // 关键：FlatList 的 ListHeaderComponent 若传入每次渲染新建的函数引用，
  // 每次 setState（如 floors 加载完成、滚动显示返回顶部按钮）都会把整块首楼卸载重挂载导致头像和图片闪一下。
  // 改为传入 React Element（useMemo），React 会原地复用首楼组件与已加载图片，彻底消除闪烁！
  const headerElement = useMemo(() => {
    if (!meta) return null;
    return (
      <View style={styles.headerBlock}>
        <View
          style={[
            styles.mainCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          <Text
            style={[
              styles.title,
              {
                color: palette.text,
                fontSize: 20 * fontMultiplier,
                lineHeight: 27.5 * fontMultiplier,
              },
            ]}>
            {meta.title}
          </Text>

          <View style={styles.authorRow}>
            <ForumAvatar
              char={meta.mainAvatarChar}
              bg={meta.mainAvatarBg}
              uri={meta.mainAvatarUrl}
              size={38}
              rounded={19}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.nameLine}>
                <Text style={[styles.authorName, { color: palette.text }]}>
                  {meta.mainAuthor}
                </Text>
                {meta.mainLevel > 0 && <LevelBadge level={meta.mainLevel} />}
                <View
                  style={[
                    styles.lzPill,
                    { backgroundColor: palette.accentSoft },
                  ]}>
                  <Text style={[styles.lzText, { color: palette.accent }]}>
                    楼主
                  </Text>
                </View>
              </View>
              <Text style={[styles.metaText, { color: palette.textTertiary }]}>
                1楼 · {meta.mainTime}
                {meta.views > 0 ? ` · ${formatCount(meta.views)} 阅读` : ''}
                {meta.repliesCount > 0
                  ? ` · ${formatCount(meta.repliesCount)} 回复`
                  : ''}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                handleCopy(`${meta.title}\n\n${meta.mainContent}`, '主楼')
              }
              style={[styles.copyPill, { backgroundColor: palette.inputBg }]}>
              <Ionicons
                name="copy-outline"
                size={14}
                color={palette.textSecondary}
              />
              <Text
                style={{
                  fontSize: 12,
                  color: palette.textSecondary,
                  fontWeight: '600',
                }}>
                复制
              </Text>
            </Pressable>
          </View>

          <RichTiebaText
            text={meta.mainContent}
            emojiSize={Math.round(19 * fontMultiplier)}
            style={[
              styles.bodyText,
              {
                color: palette.text,
                fontSize: 15.5 * fontMultiplier,
                lineHeight: 24.5 * fontMultiplier,
              },
            ]}
          />

          {meta.mainMedia.length > 0 && (
            <View style={{ gap: 10 }}>
              {meta.mainMedia.map((m, idx) => (
                <MediaCard
                  key={`main-img-${idx}`}
                  media={m}
                  naturalRatio
                  onPress={() =>
                    setViewer({
                      visible: true,
                      media: meta.mainMedia,
                      index: idx,
                    })
                  }
                />
              ))}
            </View>
          )}
        </View>

        <View style={styles.toolbarRow}>
          <Text style={[styles.repliesTitle, { color: palette.text }]}>
            全部楼层 ({floors.length}
            {meta.repliesCount > floors.length ? ` / 共 ${meta.repliesCount}` : ''}
            )
          </Text>
          <View style={styles.toolbarBtns}>
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setSortOrder((prev) => (prev === 'asc' ? 'desc' : 'asc'));
              }}
              style={[
                styles.filterToggle,
                styles.sortToggle,
                {
                  backgroundColor:
                    sortOrder === 'desc' ? palette.accentSoft : palette.surface,
                  borderColor:
                    sortOrder === 'desc' ? palette.accent : palette.separator,
                },
              ]}>
              <Ionicons
                name={sortOrder === 'desc' ? 'arrow-down' : 'arrow-up'}
                size={12.5}
                color={
                  sortOrder === 'desc' ? palette.accent : palette.textSecondary
                }
              />
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color:
                    sortOrder === 'desc'
                      ? palette.accent
                      : palette.textSecondary,
                }}>
                {sortOrder === 'desc' ? '倒序' : '正序'}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setOnlyLZ((v) => !v);
              }}
              style={[
                styles.filterToggle,
                {
                  backgroundColor: onlyLZ ? palette.accent : palette.surface,
                  borderColor: onlyLZ ? palette.accent : palette.separator,
                },
              ]}>
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '600',
                  color: onlyLZ ? '#FFFFFF' : palette.textSecondary,
                }}>
                只看楼主
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }, [
    meta,
    palette,
    fontMultiplier,
    floors.length,
    sortOrder,
    onlyLZ,
    handleCopy,
    triggerHaptic,
  ]);

  const renderFloor = ({
    item: fl,
    index,
  }: {
    item: ThreadFloor;
    index: number;
  }) => {
    const prevFloor = index > 0 ? floors[index - 1] : null;
    const gapLow = prevFloor
      ? Math.min(prevFloor.floorNumber, fl.floorNumber) + 1
      : 0;
    const gapHigh = prevFloor
      ? Math.max(prevFloor.floorNumber, fl.floorNumber) - 1
      : 0;
    const gapSize = prevFloor ? gapHigh - gapLow + 1 : 0;
    const hasGap = !onlyLZ && prevFloor && gapSize >= 10;

    return (
      <View style={styles.floorOuter}>
        {hasGap && prevFloor ? (
          <Pressable
            onPress={() => {
              const summary = debugLogRef.current.join('\n') || '暂无日志';
              Alert.alert(
                '楼层分页诊断信息',
                `第 ${gapLow}～${gapHigh} 楼未返回\n\n${summary}`,
                [
                  { text: '关闭', style: 'cancel' },
                  {
                    text: '复制发给我排查',
                    onPress: () => handleCopy(summary, '诊断信息'),
                  },
                ]
              );
            }}
            style={[
              styles.gapNotice,
              { backgroundColor: palette.accentSoft },
            ]}>
            <Ionicons
              name="information-circle-outline"
              size={14}
              color={palette.accent}
            />
            <Text style={[styles.gapText, { color: palette.textSecondary }]}>
              第 {gapLow}～{gapHigh} 楼未返回（点此复制诊断信息）
            </Text>
          </Pressable>
        ) : null}

        <View
          style={[
            styles.floorCard,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          <View style={styles.authorRow}>
            <ForumAvatar
              char={fl.author.avatarText}
              bg={fl.author.avatarBg}
              uri={fl.author.avatarUrl}
              size={32}
              rounded={16}
            />
            <View style={{ flex: 1 }}>
              <View style={styles.nameLine}>
                <Text
                  style={[
                    styles.authorName,
                    { color: palette.text, fontSize: 13.5 },
                  ]}>
                  {fl.author.nickname}
                </Text>
                {fl.author.level > 0 && <LevelBadge level={fl.author.level} />}
                {fl.isLZ && (
                  <View
                    style={[
                      styles.lzPill,
                      { backgroundColor: palette.accentSoft },
                    ]}>
                    <Text style={[styles.lzText, { color: palette.accent }]}>
                      楼主
                    </Text>
                  </View>
                )}
              </View>
              <Text style={[styles.metaText, { color: palette.textTertiary }]}>
                {fl.floorNumber}楼 · {fl.createdAt}
                {fl.location ? ` · ${fl.location}` : ''}
              </Text>
            </View>
            <View style={styles.floorActions}>
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setActiveFloorId(fl.id);
                }}
                hitSlop={8}>
                <Ionicons
                  name="chatbubble-outline"
                  size={14.5}
                  color={palette.textTertiary}
                />
              </Pressable>
              <Pressable
                onPress={() => handleCopy(fl.content, `${fl.floorNumber}楼`)}
                hitSlop={8}>
                <Ionicons
                  name="copy-outline"
                  size={15}
                  color={palette.textTertiary}
                />
              </Pressable>
            </View>
          </View>

          {fl.content ? (
            <RichTiebaText
              text={fl.content}
              emojiSize={Math.round(18.5 * fontMultiplier)}
              style={[
                styles.floorContent,
                {
                  color: palette.text,
                  fontSize: 15 * fontMultiplier,
                  lineHeight: 22.5 * fontMultiplier,
                },
              ]}
            />
          ) : null}

          {fl.media && fl.media.length > 0 && (
            <View style={styles.floorMedia}>
              {fl.media.map((m, mi) => (
                <MediaCard
                  key={m.id}
                  media={m}
                  naturalRatio
                  onPress={() =>
                    setViewer({
                      visible: true,
                      media: fl.media ?? [],
                      index: mi,
                    })
                  }
                />
              ))}
            </View>
          )}

          {fl.subReplies.length > 0 && (
            <Pressable
              onPress={() => setActiveFloorId(fl.id)}
              style={[
                styles.subBox,
                {
                  backgroundColor: palette.surfaceAlt,
                  borderColor: palette.separator,
                },
              ]}>
              {fl.subReplies.slice(0, 2).map((sr) => (
                <RichTiebaText
                  key={sr.id}
                  numberOfLines={2}
                  text={sr.content}
                  emojiSize={Math.round(16.5 * fontMultiplier)}
                  prefix={
                    <>
                      <Text style={{ color: palette.accent, fontWeight: '600' }}>
                        {sr.author.nickname}
                        {sr.isLZ ? ' (楼主)' : ''}
                      </Text>
                      ：
                    </>
                  }
                  style={[
                    styles.subText,
                    {
                      color: palette.text,
                      fontSize: 13.5 * fontMultiplier,
                    },
                  ]}
                />
              ))}
              <Text
                style={{
                  color: palette.accent,
                  fontSize: 12,
                  fontWeight: '600',
                }}>
                查看全部 {Math.max(fl.totalSubReplies, fl.subReplies.length)} 条楼中楼 ›
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  const footerElement = useMemo(() => {
    if (!meta || (loading && floors.length === 0)) return null;
    if (errorMsg && floors.length === 0) return null;
    if (loadingMore) {
      return (
        <View style={styles.footerWrap}>
          <ActivityIndicator size="small" color={palette.accent} />
          <Text style={[styles.footerText, { color: palette.textTertiary }]}>
            正在加载更多楼层...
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
            继续上滑加载更多楼层
          </Text>
        </Pressable>
      );
    }
    return (
      <View style={styles.footerWrap}>
        <Text style={[styles.footerText, { color: palette.textTertiary }]}>
          — 已加载全部楼层 —
        </Text>
      </View>
    );
  }, [
    meta,
    loading,
    floors.length,
    errorMsg,
    loadingMore,
    loadMoreError,
    hasMore,
    loadMore,
    palette.accent,
    palette.danger,
    palette.textTertiary,
  ]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: palette.background }]}>
      {/* Sticky Native iOS Header */}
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

        <Pressable
          onPress={() => {
            if (meta?.forumId) {
              router.push({
                pathname: '/forum/[id]',
                params: { id: meta.forumId },
              });
            }
          }}
          style={[
            styles.forumHeaderPill,
            { backgroundColor: palette.accentSoft },
          ]}>
          {meta?.forumAvatarUrl ? (
            <ForumAvatar
              char={meta.forumName.slice(0, 1) || '吧'}
              bg={palette.accent}
              uri={meta.forumAvatarUrl}
              size={18}
              rounded={5}
            />
          ) : null}
          <Text
            numberOfLines={1}
            style={[styles.forumHeaderText, { color: palette.accent }]}>
            {meta?.forumName ? `${meta.forumName}吧` : `帖子 #${tid}`}
          </Text>
        </Pressable>

        <Pressable
          onPress={() => loadInitial(onlyLZ, sortOrder, true)}
          hitSlop={10}
          style={styles.rightBtn}>
          <Ionicons name="refresh" size={19} color={palette.accent} />
        </Pressable>
      </View>

      {loading && !meta ? (
        <View style={styles.stateCard}>
          <ActivityIndicator color={palette.accent} size="large" />
          <Text style={[styles.stateText, { color: palette.textSecondary }]}>
            正在联网读取实时帖子与楼层...
          </Text>
        </View>
      ) : !meta && errorMsg ? (
        <View style={styles.errorWrap}>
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
              {needsVerify ? '百度贴吧要求验证或登录' : '未能读取该帖子'}
            </Text>
            <Text style={[styles.stateText, { color: palette.textSecondary }]}>
              {errorMsg}
            </Text>
            <View style={styles.actionRow}>
              <Pressable
                onPress={() => loadInitial(onlyLZ, sortOrder)}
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
          ref={listRef}
          data={floors}
          keyExtractor={(item) => item.id}
          renderItem={renderFloor}
          ListHeaderComponent={headerElement ?? undefined}
          ListFooterComponent={footerElement ?? undefined}
          ListEmptyComponent={
            loading ? (
              <View style={styles.skeletonWrap}>
                <View
                  style={[
                    styles.loadingPillCard,
                    {
                      backgroundColor: palette.surface,
                      borderColor: palette.separator,
                    },
                  ]}>
                  <ActivityIndicator size="small" color={palette.accent} />
                  <Text
                    style={{
                      color: palette.textSecondary,
                      fontSize: 13,
                      fontWeight: '500',
                    }}>
                    正在加载楼层回复...
                  </Text>
                </View>
                {[0, 1].map((i) => (
                  <View
                    key={i}
                    style={[
                      styles.floorCard,
                      {
                        backgroundColor: palette.surface,
                        borderColor: palette.separator,
                      },
                    ]}>
                    <View style={styles.skeletonHeader}>
                      <View
                        style={[
                          styles.skeletonAvatar,
                          { backgroundColor: palette.inputBg },
                        ]}
                      />
                      <View style={styles.skeletonMeta}>
                        <View
                          style={[
                            styles.skeletonBar,
                            { width: '34%', backgroundColor: palette.inputBg },
                          ]}
                        />
                        <View
                          style={[
                            styles.skeletonBar,
                            {
                              width: '22%',
                              height: 9,
                              backgroundColor: palette.inputBg,
                            },
                          ]}
                        />
                      </View>
                    </View>
                    <View
                      style={[
                        styles.skeletonBar,
                        {
                          width: i === 0 ? '88%' : '72%',
                          height: 12,
                          marginLeft: 42,
                          backgroundColor: palette.inputBg,
                        },
                      ]}
                    />
                    <View
                      style={[
                        styles.skeletonBar,
                        {
                          width: i === 0 ? '60%' : '48%',
                          height: 12,
                          marginLeft: 42,
                          backgroundColor: palette.inputBg,
                        },
                      ]}
                    />
                  </View>
                ))}
              </View>
            ) : errorMsg ? (
              <View
                style={[
                  styles.emptyFloors,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.separator,
                    paddingHorizontal: 20,
                    gap: 10,
                  },
                ]}>
                <Text
                  style={{
                    color: palette.textSecondary,
                    fontSize: 13.5,
                    textAlign: 'center',
                  }}>
                  {errorMsg}
                </Text>
                <View style={styles.actionRow}>
                  <Pressable
                    onPress={() => loadInitial(onlyLZ, sortOrder)}
                    style={[
                      styles.primaryBtn,
                      { backgroundColor: palette.accent },
                    ]}>
                    <Text style={styles.primaryBtnText}>重试加载楼层</Text>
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
            ) : (
              <View
                style={[
                  styles.emptyFloors,
                  {
                    backgroundColor: palette.surface,
                    borderColor: palette.separator,
                  },
                ]}>
                <Text style={{ color: palette.textSecondary, fontSize: 13.5 }}>
                  {onlyLZ ? '楼主暂时没有其他回复' : '暂时没有其他回复'}
                </Text>
              </View>
            )
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.45}
          onScroll={(e) => setShowTopBtn(e.nativeEvent.contentOffset.y > 260)}
          scrollEventThrottle={32}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            { paddingBottom: 24 },
          ]}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadInitial(onlyLZ, sortOrder, true)}
              tintColor={palette.accent}
            />
          }
        />
      )}

      {/* Sticky Bottom Reply Bar */}
      {meta ? (
        <View
          style={[
            styles.replyBar,
            {
              backgroundColor: palette.surface,
              borderTopColor: palette.separator,
              paddingBottom: Math.max(insets.bottom, 10),
            },
          ]}>
          {showReplyEmoji ? (
            <View style={styles.replyEmojiRow}>
              <EmojiBar
                onInsert={(token) => setReplyDraft((prev) => `${prev}${token}`)}
              />
            </View>
          ) : null}
          <View style={styles.replyInputRow}>
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                setShowReplyEmoji((v) => !v);
              }}
              disabled={sendingReply}
              hitSlop={6}
              style={[
                styles.replyEmojiBtn,
                {
                  backgroundColor: showReplyEmoji
                    ? palette.accentSoft
                    : palette.inputBg,
                },
              ]}>
              <Ionicons
                name={showReplyEmoji ? 'happy' : 'happy-outline'}
                size={20}
                color={showReplyEmoji ? palette.accent : palette.textSecondary}
              />
            </Pressable>
            <TextInput
              value={replyDraft}
              onChangeText={setReplyDraft}
              editable={!sendingReply}
              placeholder="说点什么，回复楼主..."
              placeholderTextColor={palette.textTertiary}
              style={[
                styles.replyInput,
                {
                  backgroundColor: palette.inputBg,
                  color: palette.text,
                },
              ]}
              onSubmitEditing={handleSendReply}
              returnKeyType="send"
            />
            <Pressable
              onPress={handleSendReply}
              disabled={!replyDraft.trim() || sendingReply}
              style={[
                styles.replySendBtn,
                {
                  backgroundColor:
                    replyDraft.trim() && !sendingReply
                      ? palette.accent
                      : palette.inputBg,
                },
              ]}>
              {sendingReply ? (
                <ActivityIndicator size="small" color={palette.accent} />
              ) : (
                <Ionicons
                  name="arrow-up"
                  size={18}
                  color={replyDraft.trim() ? '#FFFFFF' : palette.textTertiary}
                />
              )}
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* Native Liquid Glass Back-to-Top */}
      {showTopBtn &&
        (USE_NATIVE_LIQUID_GLASS ? (
          <GlassView
            glassEffectStyle="regular"
            isInteractive
            colorScheme={palette.isDark ? 'dark' : 'light'}
            style={[
              styles.topFabNative,
              {
                bottom:
                  Math.max(insets.bottom, 10) + (meta ? 70 : 18),
              },
            ]}>
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                listRef.current?.scrollToOffset({ offset: 0, animated: true });
              }}
              style={styles.topFabInner}>
              <Ionicons name="arrow-up" size={20} color={palette.accent} />
            </Pressable>
          </GlassView>
        ) : (
          <Pressable
            onPress={() => {
              triggerHaptic('light');
              listRef.current?.scrollToOffset({ offset: 0, animated: true });
            }}
            style={[
              styles.topFabFallback,
              {
                bottom:
                  Math.max(insets.bottom, 10) + (meta ? 70 : 18),
                backgroundColor: palette.isDark
                  ? 'rgba(38, 38, 44, 0.56)'
                  : 'rgba(255, 255, 255, 0.68)',
                borderColor: palette.isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(15, 23, 42, 0.09)',
              },
            ]}>
            {Platform.OS !== 'android' ? (
              <BlurView
                intensity={palette.isDark ? 72 : 84}
                tint={palette.blurTint}
                style={StyleSheet.absoluteFill}
              />
            ) : null}
            <Ionicons name="arrow-up" size={20} color={palette.accent} />
          </Pressable>
        ))}

      {toast ? (
        <View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            {
              bottom:
                Math.max(insets.bottom, 10) + (meta ? 76 : 24),
            },
          ]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      {/* Zero-size same-origin cookie bridge (never affects layout) */}
      <TiebaJsonBridge ref={bridgeRef} />

      <SubReplySheet
        visible={Boolean(activeFloor)}
        threadId={`live-${tid}`}
        floor={activeFloor}
        onClose={() => setActiveFloorId(null)}
        onSendLiveSubReply={handleSendLiveSubReply}
      />

      <ImageViewerModal
        visible={viewer.visible}
        mediaList={viewer.media}
        initialIndex={viewer.index}
        onClose={() => setViewer((v) => ({ ...v, visible: false }))}
      />
    </KeyboardAvoidingView>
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
  forumHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    maxWidth: 190,
  },
  forumHeaderText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  rightBtn: {
    minWidth: 66,
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  content: {
    padding: 16,
    gap: 10,
  },
  headerBlock: {
    gap: 14,
    marginBottom: 4,
  },
  stateCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  errorWrap: {
    padding: 16,
  },
  noticeCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    alignItems: 'center',
    gap: 12,
    marginTop: 20,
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
  mainCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    gap: 12,
  },
  title: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorName: {
    fontSize: 14.5,
    fontWeight: '700',
  },
  lzPill: {
    paddingHorizontal: 5.5,
    paddingVertical: 1,
    borderRadius: 5,
  },
  lzText: {
    fontSize: 10,
    fontWeight: '700',
  },
  metaText: {
    fontSize: 11.5,
    marginTop: 1,
  },
  copyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  bodyText: {
    fontWeight: '400',
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  toolbarBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  repliesTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  filterToggle: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sortToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  emptyFloors: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 32,
    alignItems: 'center',
  },
  skeletonWrap: {
    gap: 10,
  },
  loadingPillCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 11,
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
  },
  skeletonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  skeletonAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  skeletonMeta: {
    flex: 1,
    gap: 6,
  },
  skeletonBar: {
    height: 11,
    borderRadius: 5,
  },
  floorOuter: {
    gap: 8,
  },
  gapNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  gapText: {
    flex: 1,
    fontSize: 11.5,
    lineHeight: 16,
  },
  floorCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 8,
  },
  floorContent: {
    paddingLeft: 42,
  },
  floorMedia: {
    marginTop: 2,
    gap: 8,
  },
  floorActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  replyBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 9,
    gap: 6,
  },
  replyEmojiRow: {
    paddingBottom: 2,
  },
  replyInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  replyEmojiBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyInput: {
    flex: 1,
    height: 38,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 14,
    fontSize: 14.5,
  },
  replySendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  subBox: {
    marginLeft: 42,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 5,
  },
  subText: {
    lineHeight: 19,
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
  topFabNative: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
  },
  topFabInner: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topFabFallback: {
    position: 'absolute',
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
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
