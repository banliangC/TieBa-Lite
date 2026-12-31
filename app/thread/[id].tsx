import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as Clipboard from 'expo-clipboard';
import {
  GlassView,
  isGlassEffectAPIAvailable,
  isLiquidGlassAvailable,
} from 'expo-glass-effect';
import { router, useLocalSearchParams } from 'expo-router';
import React, {
  type ComponentRef,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmojiBar } from '@/components/EmojiBar';
import { ForumAvatar, LevelBadge } from '@/components/ForumBadge';
import { ImageViewerModal } from '@/components/ImageViewerModal';
import { LiveThreadView } from '@/components/LiveThreadView';
import { MediaCard } from '@/components/MediaCard';
import { SegmentedControl } from '@/components/SegmentedControl';
import { SubReplySheet } from '@/components/SubReplySheet';
import { useApp } from '@/store/AppContext';
import { formatCount, RADIUS } from '@/theme/palette';
import type { TiebaMedia } from '@/types/tieba';

type SortOrder = 'asc' | 'desc';

const USE_NATIVE_LIQUID_GLASS =
  isLiquidGlassAvailable() && isGlassEffectAPIAvailable();

export default function ThreadDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rawId = typeof id === 'string' ? id : '';

  if (rawId.startsWith('live-')) {
    return <LiveThreadView tid={rawId.slice('live-'.length)} />;
  }

  return <DemoThreadDetailScreen id={rawId} />;
}

function DemoThreadDetailScreen({ id }: { id: string }) {
  const {
    palette,
    fontMultiplier,
    threads,
    likedThreadIds,
    bookmarkedThreadIds,
    toggleLikeThread,
    toggleBookmarkThread,
    toggleLikeFloor,
    addFloorReply,
    recordHistory,
    triggerHaptic,
  } = useApp();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);

  const [onlyLZ, setOnlyLZ] = useState(false);
  const [sortOrder, setSortOrder] = useState<SortOrder>('asc');
  const [replyDraft, setReplyDraft] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeFloorId, setActiveFloorId] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{
    visible: boolean;
    media: TiebaMedia[];
    index: number;
  }>({ visible: false, media: [], index: 0 });

  const handleCopyText = async (text: string, label: string) => {
    try {
      await Clipboard.setStringAsync(text);
      triggerHaptic('light');
      setToast(`已复制${label}`);
      setTimeout(() => setToast(null), 1600);
    } catch {
      setToast('复制失败，请长按手动选择');
      setTimeout(() => setToast(null), 1600);
    }
  };

  const thread = threads.find((t) => t.id === id);

  useEffect(() => {
    if (id) {
      recordHistory(id);
    }
  }, [id, recordHistory]);

  const displayedFloors = useMemo(() => {
    if (!thread) return [];
    const list = onlyLZ
      ? thread.floors.filter((fl) => fl.isLZ)
      : thread.floors;
    return [...list].sort((a, b) =>
      sortOrder === 'asc'
        ? a.floorNumber - b.floorNumber
        : b.floorNumber - a.floorNumber
    );
  }, [thread, onlyLZ, sortOrder]);

  const activeFloor = useMemo(() => {
    if (!thread || !activeFloorId) return null;
    return thread.floors.find((fl) => fl.id === activeFloorId) ?? null;
  }, [thread, activeFloorId]);

  if (!thread) {
    return (
      <View
        style={[
          styles.emptyScreen,
          { backgroundColor: palette.background },
        ]}>
        <Text style={{ color: palette.textSecondary, fontSize: 15 }}>
          没有找到这篇帖子
        </Text>
        <Pressable
          onPress={() => router.back()}
          style={[styles.backPill, { backgroundColor: palette.accent }]}>
          <Text style={{ color: '#FFFFFF', fontWeight: '600' }}>返回</Text>
        </Pressable>
      </View>
    );
  }

  const isLiked = likedThreadIds.includes(thread.id);
  const isBookmarked = bookmarkedThreadIds.includes(thread.id);

  const handleSendReply = () => {
    if (!replyDraft.trim()) return;
    addFloorReply(thread.id, replyDraft);
    setReplyDraft('');
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.screen, { backgroundColor: palette.background }]}>
      {/* Sticky Header */}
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
          onPress={() =>
            router.push({
              pathname: '/forum/[id]',
              params: { id: thread.forumId },
            })
          }
          style={[
            styles.forumHeaderPill,
            { backgroundColor: palette.accentSoft },
          ]}>
          <Text
            numberOfLines={1}
            style={[styles.forumHeaderText, { color: palette.accent }]}>
            {thread.forumName}吧
          </Text>
        </Pressable>

        <Pressable
          onPress={() => toggleBookmarkThread(thread.id)}
          hitSlop={10}
          style={styles.rightBtn}>
          <Ionicons
            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
            size={21}
            color={palette.accent}
          />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        onScroll={(e) => setShowTopBtn(e.nativeEvent.contentOffset.y > 220)}
        scrollEventThrottle={32}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {/* Main Post (1楼) */}
        <View
          style={[
            styles.mainPost,
            {
              backgroundColor: palette.surface,
              borderColor: palette.separator,
            },
          ]}>
          <View style={styles.badgeStrip}>
            {thread.isPinned && (
              <View
                style={[styles.badge, { backgroundColor: palette.accentSoft }]}>
                <Text style={[styles.badgeText, { color: palette.accent }]}>
                  置顶
                </Text>
              </View>
            )}
            {thread.isElite && (
              <View
                style={[styles.badge, { backgroundColor: palette.goldSoft }]}>
                <Text style={[styles.badgeText, { color: palette.gold }]}>
                  精华
                </Text>
              </View>
            )}
            {thread.tags?.map((tag) => (
              <View
                key={tag}
                style={[styles.badge, { backgroundColor: palette.inputBg }]}>
                <Text
                  style={[
                    styles.badgeText,
                    { color: palette.textSecondary },
                  ]}>
                  #{tag}
                </Text>
              </View>
            ))}
          </View>

          <Text
            style={[
              styles.title,
              {
                color: palette.text,
                fontSize: 20.5 * fontMultiplier,
                lineHeight: 28 * fontMultiplier,
              },
            ]}>
            {thread.title}
          </Text>

          <View style={styles.authorRow}>
            <ForumAvatar
              char={thread.author.avatarText}
              bg={thread.author.avatarBg}
              size={38}
              rounded={19}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.nameLine}>
                <Text
                  style={[
                    styles.authorName,
                    { color: palette.text, fontSize: 14.5 * fontMultiplier },
                  ]}>
                  {thread.author.nickname}
                </Text>
                <LevelBadge level={thread.author.level} />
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
                1楼 · {thread.createdAt} · {thread.location} ·{' '}
                {formatCount(thread.views)} 阅读
              </Text>
            </View>
          </View>

          <Text
            style={[
              styles.bodyText,
              {
                color: palette.text,
                fontSize: 16 * fontMultiplier,
                lineHeight: 25 * fontMultiplier,
              },
            ]}>
            {thread.content}
          </Text>

          {thread.media.length > 0 && (
            <View style={styles.mediaStack}>
              {thread.media.map((m, idx) => (
                <MediaCard
                  key={m.id}
                  media={m}
                  naturalRatio
                  onPress={() =>
                    setViewer({
                      visible: true,
                      media: thread.media,
                      index: idx,
                    })
                  }
                />
              ))}
            </View>
          )}

          {/* Post Actions */}
          <View
            style={[
              styles.postActionBar,
              { borderTopColor: palette.separator },
            ]}>
            <Pressable
              onPress={() => toggleLikeThread(thread.id)}
              style={[
                styles.postActionPill,
                {
                  backgroundColor: isLiked
                    ? palette.dangerSoft
                    : palette.inputBg,
                },
              ]}>
              <Ionicons
                name={isLiked ? 'heart' : 'heart-outline'}
                size={18}
                color={isLiked ? palette.danger : palette.textSecondary}
              />
              <Text
                style={[
                  styles.postActionText,
                  {
                    color: isLiked ? palette.danger : palette.textSecondary,
                  },
                ]}>
                点赞 {formatCount(thread.likes)}
              </Text>
            </Pressable>

            <Pressable
              onPress={() => toggleBookmarkThread(thread.id)}
              style={[
                styles.postActionPill,
                {
                  backgroundColor: isBookmarked
                    ? palette.accentSoft
                    : palette.inputBg,
                },
              ]}>
              <Ionicons
                name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
                size={17}
                color={isBookmarked ? palette.accent : palette.textSecondary}
              />
              <Text
                style={[
                  styles.postActionText,
                  {
                    color: isBookmarked
                      ? palette.accent
                      : palette.textSecondary,
                  },
                ]}>
                {isBookmarked ? '已收藏' : '收藏'}
              </Text>
            </Pressable>

            <Pressable
              onPress={() =>
                handleCopyText(`${thread.title}\n\n${thread.content}`, '主楼内容')
              }
              style={[
                styles.postActionPill,
                { backgroundColor: palette.inputBg },
              ]}>
              <Ionicons
                name="copy-outline"
                size={16}
                color={palette.textSecondary}
              />
              <Text
                style={[
                  styles.postActionText,
                  { color: palette.textSecondary },
                ]}>
                复制
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Floor Toolbar */}
        <View style={styles.toolbarRow}>
          <Text style={[styles.repliesTitle, { color: palette.text }]}>
            全部回复 ({thread.floors.length})
          </Text>

          <View style={styles.toolbarControls}>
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
                style={[
                  styles.filterToggleText,
                  { color: onlyLZ ? '#FFFFFF' : palette.textSecondary },
                ]}>
                只看楼主
              </Text>
            </Pressable>

            <View style={{ width: 112 }}>
              <SegmentedControl<SortOrder>
                value={sortOrder}
                onChange={setSortOrder}
                options={[
                  { key: 'asc', label: '正序' },
                  { key: 'desc', label: '倒序' },
                ]}
              />
            </View>
          </View>
        </View>

        {/* Floors List */}
        {displayedFloors.length === 0 ? (
          <View
            style={[
              styles.emptyFloors,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            <Ionicons
              name="chatbubble-ellipses-outline"
              size={28}
              color={palette.textTertiary}
            />
            <Text style={{ color: palette.textSecondary, fontSize: 13.5 }}>
              {onlyLZ ? '楼主还没有在其他楼层补充内容' : '还没有回复，来抢个沙发吧'}
            </Text>
          </View>
        ) : (
          <View
            style={[
              styles.floorsCard,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            {displayedFloors.map((floor, idx) => (
              <View
                key={floor.id}
                style={[
                  styles.floorItem,
                  idx > 0 && {
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderTopColor: palette.separator,
                  },
                ]}>
                <View style={styles.floorHeader}>
                  <View style={styles.authorRow}>
                    <ForumAvatar
                      char={floor.author.avatarText}
                      bg={floor.author.avatarBg}
                      size={32}
                      rounded={16}
                    />
                    <View>
                      <View style={styles.nameLine}>
                        <Text
                          style={[
                            styles.floorAuthor,
                            { color: palette.text },
                          ]}>
                          {floor.author.nickname}
                        </Text>
                        <LevelBadge level={floor.author.level} />
                        {floor.isLZ && (
                          <View
                            style={[
                              styles.lzPill,
                              { backgroundColor: palette.accentSoft },
                            ]}>
                            <Text
                              style={[
                                styles.lzText,
                                { color: palette.accent },
                              ]}>
                              楼主
                            </Text>
                          </View>
                        )}
                      </View>
                      <Text
                        style={[
                          styles.metaText,
                          { color: palette.textTertiary },
                        ]}>
                        {floor.floorNumber}楼 · {floor.createdAt} ·{' '}
                        {floor.location}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    onPress={() => toggleLikeFloor(thread.id, floor.id)}
                    hitSlop={8}
                    style={styles.floorLikeBtn}>
                    <Ionicons
                      name={floor.isLiked ? 'heart' : 'heart-outline'}
                      size={16}
                      color={
                        floor.isLiked ? palette.danger : palette.textTertiary
                      }
                    />
                    <Text
                      style={[
                        styles.floorLikeText,
                        {
                          color: floor.isLiked
                            ? palette.danger
                            : palette.textTertiary,
                        },
                      ]}>
                      {floor.likes}
                    </Text>
                  </Pressable>
                </View>

                <Pressable
                  onLongPress={() =>
                    handleCopyText(floor.content, `${floor.floorNumber}楼`)
                  }
                  delayLongPress={320}>
                  <Text
                    style={[
                      styles.floorContent,
                      {
                        color: palette.text,
                        fontSize: 15 * fontMultiplier,
                        lineHeight: 22.5 * fontMultiplier,
                      },
                    ]}>
                    {floor.content}
                  </Text>
                </Pressable>

                {/* Floor-in-floor preview box */}
                {floor.subReplies.length > 0 ? (
                  <Pressable
                    onPress={() => setActiveFloorId(floor.id)}
                    style={[
                      styles.subPreviewBox,
                      {
                        backgroundColor: palette.surfaceAlt,
                        borderColor: palette.separator,
                      },
                    ]}>
                    {floor.subReplies.slice(0, 2).map((sr) => (
                      <Text
                        key={sr.id}
                        numberOfLines={2}
                        style={[
                          styles.subPreviewText,
                          {
                            color: palette.text,
                            fontSize: 13.5 * fontMultiplier,
                            lineHeight: 19 * fontMultiplier,
                          },
                        ]}>
                        <Text
                          style={{
                            color: palette.accent,
                            fontWeight: '600',
                          }}>
                          {sr.author.nickname}
                          {sr.isLZ ? ' (楼主)' : ''}
                        </Text>
                        {sr.replyToName ? ` 回复 ${sr.replyToName}` : ''}：
                        {sr.content}
                      </Text>
                    ))}
                    <View style={styles.subMoreRow}>
                      <Text
                        style={[
                          styles.subMoreText,
                          { color: palette.accent },
                        ]}>
                        查看全部 {floor.subReplies.length} 条楼中楼并回复
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={13}
                        color={palette.accent}
                      />
                    </View>
                  </Pressable>
                ) : (
                  <View style={styles.floorActionRow}>
                    <Pressable
                      onPress={() => setActiveFloorId(floor.id)}
                      style={styles.replyLinkRow}>
                      <Ionicons
                        name="chatbubble-outline"
                        size={13}
                        color={palette.textTertiary}
                      />
                      <Text
                        style={[
                          styles.replyLinkText,
                          { color: palette.textTertiary },
                        ]}>
                        楼中楼回复
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        handleCopyText(floor.content, `${floor.floorNumber}楼`)
                      }
                      style={styles.copyLinkRow}>
                      <Ionicons
                        name="copy-outline"
                        size={13}
                        color={palette.textTertiary}
                      />
                      <Text
                        style={[
                          styles.replyLinkText,
                          { color: palette.textTertiary },
                        ]}>
                        复制
                      </Text>
                    </Pressable>
                  </View>
                )}
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Floating Liquid Glass Back-to-Top Button */}
      {showTopBtn &&
        (USE_NATIVE_LIQUID_GLASS ? (
          <GlassView
            glassEffectStyle="regular"
            isInteractive
            colorScheme={palette.isDark ? 'dark' : 'light'}
            style={[
              styles.topFabNative,
              { bottom: Math.max(insets.bottom, 10) + (showEmoji ? 114 : 68) },
            ]}>
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                scrollRef.current?.scrollTo({ y: 0, animated: true });
              }}
              style={styles.topFabInner}>
              <Ionicons name="arrow-up" size={20} color={palette.accent} />
            </Pressable>
          </GlassView>
        ) : (
          <Pressable
            onPress={() => {
              triggerHaptic('light');
              scrollRef.current?.scrollTo({ y: 0, animated: true });
            }}
            style={({ pressed }) => [
              styles.topFabFallback,
              {
                bottom: Math.max(insets.bottom, 10) + (showEmoji ? 114 : 68),
                backgroundColor: palette.isDark
                  ? 'rgba(38, 38, 44, 0.56)'
                  : 'rgba(255, 255, 255, 0.68)',
                borderColor: palette.isDark
                  ? 'rgba(255, 255, 255, 0.14)'
                  : 'rgba(15, 23, 42, 0.09)',
                transform: [{ scale: pressed ? 0.92 : 1 }],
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

      {/* Toast */}
      {toast ? (
        <View
          pointerEvents="none"
          style={[
            styles.toastWrap,
            { bottom: Math.max(insets.bottom, 10) + (showEmoji ? 118 : 72) },
          ]}>
          <Text style={styles.toastText}>{toast}</Text>
        </View>
      ) : null}

      {/* Bottom Reply Composer */}
      <View
        style={[
          styles.composerWrap,
          {
            paddingBottom: Math.max(insets.bottom, 10),
            backgroundColor: palette.surface,
            borderTopColor: palette.separator,
          },
        ]}>
        {showEmoji && (
          <EmojiBar
            onInsert={(token) => setReplyDraft((prev) => `${prev}${token}`)}
          />
        )}
        <View style={styles.composerBar}>
          <Pressable
            onPress={() => {
              triggerHaptic('light');
              setShowEmoji((v) => !v);
            }}
            hitSlop={6}
            style={[
              styles.emojiToggle,
              {
                backgroundColor: showEmoji
                  ? palette.accentSoft
                  : palette.inputBg,
              },
            ]}>
            <Ionicons
              name={showEmoji ? 'happy' : 'happy-outline'}
              size={20}
              color={showEmoji ? palette.accent : palette.textSecondary}
            />
          </Pressable>
          <TextInput
            value={replyDraft}
            onChangeText={setReplyDraft}
            placeholder="写下你的回复...（本地演示）"
            placeholderTextColor={palette.textTertiary}
            style={[
              styles.replyInput,
              {
                backgroundColor: palette.inputBg,
                color: palette.text,
              },
            ]}
            returnKeyType="send"
            onSubmitEditing={handleSendReply}
          />
          <Pressable
            onPress={handleSendReply}
            disabled={!replyDraft.trim()}
            style={[
              styles.sendBtn,
              {
                backgroundColor: replyDraft.trim()
                  ? palette.accent
                  : palette.inputBg,
              },
            ]}>
            <Ionicons
              name="arrow-up"
              size={19}
              color={replyDraft.trim() ? '#FFFFFF' : palette.textTertiary}
            />
          </Pressable>
        </View>
      </View>

      <SubReplySheet
        visible={Boolean(activeFloor)}
        threadId={thread.id}
        floor={activeFloor}
        onClose={() => setActiveFloorId(null)}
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
  forumHeaderPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
    maxWidth: 160,
  },
  forumHeaderText: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  rightBtn: {
    minWidth: 70,
    alignItems: 'flex-end',
    paddingRight: 8,
  },
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 28,
  },
  mainPost: {
    borderRadius: RADIUS.card,
    padding: 16,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 13,
  },
  badgeStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  title: {
    fontWeight: '800',
    letterSpacing: -0.35,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorName: {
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
  },
  bodyText: {
    fontWeight: '400',
  },
  mediaStack: {
    gap: 10,
    marginTop: 2,
  },
  postActionBar: {
    flexDirection: 'row',
    gap: 10,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  postActionPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9.5,
    borderRadius: RADIUS.control,
  },
  postActionText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  toolbarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  repliesTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  toolbarControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  filterToggle: {
    paddingHorizontal: 10,
    paddingVertical: 6.5,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
  },
  filterToggleText: {
    fontSize: 12.5,
    fontWeight: '600',
  },
  emptyFloors: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 36,
    alignItems: 'center',
    gap: 8,
  },
  floorsCard: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  floorItem: {
    padding: 15,
    gap: 9,
  },
  floorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  floorAuthor: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  floorLikeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  floorLikeText: {
    fontSize: 12,
    fontWeight: '500',
  },
  floorContent: {
    fontWeight: '400',
    paddingLeft: 42,
  },
  subPreviewBox: {
    marginLeft: 42,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 9,
    gap: 5,
  },
  subPreviewText: {
    fontWeight: '400',
  },
  subMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    marginTop: 2,
  },
  subMoreText: {
    fontSize: 12,
    fontWeight: '600',
  },
  floorActionRow: {
    marginLeft: 42,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  replyLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  copyLinkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 2,
  },
  replyLinkText: {
    fontSize: 12,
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
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
    elevation: 6,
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
  composerWrap: {
    paddingHorizontal: 14,
    paddingTop: 8,
    gap: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  composerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emojiToggle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  replyInput: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 15,
    fontSize: 14.5,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
