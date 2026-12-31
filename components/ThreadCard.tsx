import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ForumAvatar } from '@/components/ForumBadge';
import { MediaCard } from '@/components/MediaCard';
import { RichTiebaText } from '@/components/RichTiebaText';
import { useApp } from '@/store/AppContext';
import { formatCount, RADIUS } from '@/theme/palette';
import type { TiebaMedia, TiebaThread } from '@/types/tieba';

function ratioOf(m: TiebaMedia): number {
  return m.aspectRatio && Number.isFinite(m.aspectRatio) && m.aspectRatio > 0
    ? m.aspectRatio
    : 4 / 3;
}

function clamp(v: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, v));
}

function ProportionalRow({
  items,
  startIndex,
  allMedia,
  onPressMedia,
}: {
  items: TiebaMedia[];
  startIndex: number;
  allMedia: TiebaMedia[];
  onPressMedia?: (mediaList: TiebaMedia[], index: number) => void;
}) {
  const weights = items.map((m) => clamp(ratioOf(m), 0.55, 1.85));
  const totalWeight = weights.reduce((acc, w) => acc + w, 0);
  const rowAspect = clamp(totalWeight, 1.35, 2.9);

  return (
    <View style={[styles.propRow, { aspectRatio: rowAspect }]}>
      {items.map((item, idx) => (
        <View
          key={item.id}
          style={[styles.propCell, { flex: weights[idx] }]}>
          <MediaCard
            media={item}
            fillParent
            fit="contain"
            onPress={
              onPressMedia
                ? () => onPressMedia(allMedia, startIndex + idx)
                : undefined
            }
          />
        </View>
      ))}
    </View>
  );
}

function FeedMediaGrid({
  media,
  onPressMedia,
}: {
  media: TiebaMedia[];
  onPressMedia?: (mediaList: TiebaMedia[], index: number) => void;
}) {
  const allReal = media.every((m) => m.type === 'image' && Boolean(m.uri));

  // 离线演示卡片仍保持原有简洁三栏排布
  if (!allReal) {
    return (
      <View style={styles.mediaRow}>
        {media.slice(0, 3).map((item, idx) => (
          <View key={item.id} style={styles.mediaCell}>
            <MediaCard
              media={item}
              height={media.length === 1 ? 148 : 96}
              compact={media.length >= 3}
              onPress={onPressMedia ? () => onPressMedia(media, idx) : undefined}
            />
          </View>
        ))}
      </View>
    );
  }

  // 1 张图：参考微博/X 的等比缩放布局——横图铺满，竖图自动收窄保持整张完整可见
  if (media.length === 1) {
    const r = ratioOf(media[0]);
    const widthPct =
      r >= 1.25
        ? '100%'
        : r >= 0.85
        ? '78%'
        : (`${clamp(Math.round(r * 92), 48, 72)}%` as const);
    return (
      <View style={{ width: widthPct }}>
        <MediaCard
          media={media[0]}
          naturalRatio
          onPress={onPressMedia ? () => onPressMedia(media, 0) : undefined}
        />
      </View>
    );
  }

  // 2 张图：按各自真实宽高比分配宽度，同一行等高完整展示（类似 X/Telegram 缩放拼图）
  if (media.length === 2) {
    return (
      <ProportionalRow
        items={media}
        startIndex={0}
        allMedia={media}
        onPressMedia={onPressMedia}
      />
    );
  }

  // 3 张图：首张为横图时用「上 1 下 2」比例拼图；否则用三列完整缩放网格
  if (media.length === 3) {
    if (ratioOf(media[0]) >= 1.2) {
      return (
        <View style={styles.mediaStack}>
          <MediaCard
            media={media[0]}
            naturalRatio
            onPress={onPressMedia ? () => onPressMedia(media, 0) : undefined}
          />
          <ProportionalRow
            items={media.slice(1, 3)}
            startIndex={1}
            allMedia={media}
            onPressMedia={onPressMedia}
          />
        </View>
      );
    }
    return (
      <ProportionalRow
        items={media}
        startIndex={0}
        allMedia={media}
        onPressMedia={onPressMedia}
      />
    );
  }

  // 4 张图：2×2 等比两行拼图（避免 3+1 留空洞）
  if (media.length === 4) {
    return (
      <View style={styles.mediaStack}>
        <ProportionalRow
          items={media.slice(0, 2)}
          startIndex={0}
          allMedia={media}
          onPressMedia={onPressMedia}
        />
        <ProportionalRow
          items={media.slice(2, 4)}
          startIndex={2}
          allMedia={media}
          onPressMedia={onPressMedia}
        />
      </View>
    );
  }

  // 5～9+ 张图：经典 3 列九宫格，统一 contain 保证每张都完整不裁切，超过 9 张显示 +N
  const visible = media.slice(0, 9);
  const extraCount = Math.max(0, media.length - 9);
  const rows: TiebaMedia[][] = [];
  for (let i = 0; i < visible.length; i += 3) {
    rows.push(visible.slice(i, i + 3));
  }
  return (
    <View style={styles.mediaStack}>
      {rows.map((row, rIdx) => (
        <View key={rIdx} style={styles.gridRow}>
          {row.map((item, cIdx) => {
            const absIdx = rIdx * 3 + cIdx;
            const isLastWithMore = absIdx === 8 && extraCount > 0;
            return (
              <View key={item.id} style={styles.gridCell}>
                <MediaCard
                  media={item}
                  fillParent
                  fit="contain"
                  overlayCount={isLastWithMore ? extraCount : 0}
                  onPress={
                    onPressMedia
                      ? () => onPressMedia(media, absIdx)
                      : undefined
                  }
                />
              </View>
            );
          })}
          {row.length < 3 &&
            Array.from({ length: 3 - row.length }).map((_, padIdx) => (
              <View key={`pad-${padIdx}`} style={styles.gridCellEmpty} />
            ))}
        </View>
      ))}
    </View>
  );
}

interface ThreadCardProps {
  thread: TiebaThread;
  hideForumName?: boolean;
  onPress: () => void;
  onPressForum?: () => void;
  onPressMedia?: (mediaList: TiebaMedia[], index: number) => void;
}

export function ThreadCard({
  thread,
  hideForumName,
  onPress,
  onPressForum,
  onPressMedia,
}: ThreadCardProps) {
  const {
    palette,
    fontMultiplier,
    settings,
    likedThreadIds,
    bookmarkedThreadIds,
    toggleLikeThread,
    toggleBookmarkThread,
  } = useApp();

  const isLiked = likedThreadIds.includes(thread.id);
  const isBookmarked = bookmarkedThreadIds.includes(thread.id);
  const compact = settings.compactCards;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          backgroundColor: palette.surface,
          borderColor: palette.separator,
          paddingVertical: compact ? 12 : 15,
          transform: [{ scale: pressed ? 0.992 : 1 }],
        },
      ]}>
      {/* Header Row */}
      <View style={styles.headerRow}>
        <Pressable
          onPress={onPressForum ?? onPress}
          style={styles.authorWrap}
          hitSlop={6}>
          <ForumAvatar
            char={thread.author.avatarText}
            bg={thread.author.avatarBg}
            uri={thread.author.avatarUrl}
            size={32}
            rounded={16}
          />
          <View style={styles.authorMeta}>
            <View style={styles.nameLine}>
              <Text
                numberOfLines={1}
                style={[
                  styles.authorName,
                  { color: palette.text, fontSize: 13.5 * fontMultiplier },
                ]}>
                {thread.author.nickname}
              </Text>
              {!hideForumName && (
                <View
                  style={[
                    styles.forumChip,
                    { backgroundColor: palette.accentSoft },
                  ]}>
                  <Text
                    style={[styles.forumChipText, { color: palette.accent }]}>
                    {thread.forumName}吧
                  </Text>
                </View>
              )}
            </View>
            <Text style={[styles.timeText, { color: palette.textTertiary }]}>
              {thread.createdAt} · {thread.location}
            </Text>
          </View>
        </Pressable>

        <View style={styles.badgesRow}>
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
          {thread.isHot && !thread.isPinned && (
            <View
              style={[styles.badge, { backgroundColor: palette.dangerSoft }]}>
              <Text style={[styles.badgeText, { color: palette.danger }]}>
                热议
              </Text>
            </View>
          )}
        </View>
      </View>

      {/* Title & Excerpt */}
      <RichTiebaText
        numberOfLines={2}
        text={thread.title}
        emojiSize={Math.round(19 * fontMultiplier)}
        style={[
          styles.title,
          {
            color: palette.text,
            fontSize: 16.5 * fontMultiplier,
            lineHeight: 23 * fontMultiplier,
          },
        ]}
      />

      {!compact && (
        <RichTiebaText
          numberOfLines={2}
          text={thread.excerpt}
          emojiSize={Math.round(17 * fontMultiplier)}
          style={[
            styles.excerpt,
            {
              color: palette.textSecondary,
              fontSize: 14.5 * fontMultiplier,
              lineHeight: 21 * fontMultiplier,
            },
          ]}
        />
      )}

      {/* Media Preview Grid */}
      {thread.media.length > 0 && !compact && (
        <FeedMediaGrid media={thread.media} onPressMedia={onPressMedia} />
      )}

      {/* Footer Actions */}
      <View
        style={[
          styles.footerRow,
          { borderTopColor: palette.separator },
        ]}>
        <View style={styles.footerLeft}>
          <Pressable
            onPress={() => toggleLikeThread(thread.id)}
            hitSlop={10}
            style={styles.actionBtn}>
            <Ionicons
              name={isLiked ? 'heart' : 'heart-outline'}
              size={17}
              color={isLiked ? palette.danger : palette.textSecondary}
            />
            <Text
              style={[
                styles.actionText,
                {
                  color: isLiked ? palette.danger : palette.textSecondary,
                },
              ]}>
              {formatCount(thread.likes)}
            </Text>
          </Pressable>

          <View style={styles.actionBtn}>
            <Ionicons
              name="chatbubble-outline"
              size={16}
              color={palette.textSecondary}
            />
            <Text
              style={[styles.actionText, { color: palette.textSecondary }]}>
              {formatCount(thread.repliesCount)}
            </Text>
          </View>

          <View style={styles.actionBtn}>
            <Ionicons
              name="eye-outline"
              size={16}
              color={palette.textTertiary}
            />
            <Text style={[styles.actionText, { color: palette.textTertiary }]}>
              {formatCount(thread.views)}
            </Text>
          </View>
        </View>

        <Pressable
          onPress={() => toggleBookmarkThread(thread.id)}
          hitSlop={10}
          style={styles.bookmarkBtn}>
          <Ionicons
            name={isBookmarked ? 'bookmark' : 'bookmark-outline'}
            size={17}
            color={isBookmarked ? palette.accent : palette.textTertiary}
          />
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: RADIUS.card,
    paddingHorizontal: 15,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 1,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  authorWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  authorMeta: {
    flex: 1,
    gap: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorName: {
    fontWeight: '600',
    flexShrink: 1,
  },
  forumChip: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  forumChipText: {
    fontSize: 10.5,
    fontWeight: '600',
  },
  timeText: {
    fontSize: 11.5,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 5,
  },
  badge: {
    paddingHorizontal: 6.5,
    paddingVertical: 2.5,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  title: {
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  excerpt: {
    fontWeight: '400',
  },
  mediaRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 2,
  },
  mediaCell: {
    flex: 1,
  },
  mediaStack: {
    gap: 6,
    marginTop: 2,
  },
  propRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 6,
  },
  propCell: {
    height: '100%',
  },
  gridRow: {
    flexDirection: 'row',
    gap: 6,
  },
  gridCell: {
    flex: 1,
    aspectRatio: 1,
  },
  gridCellEmpty: {
    flex: 1,
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 10,
    marginTop: 2,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4.5,
  },
  actionText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  bookmarkBtn: {
    padding: 2,
  },
});
