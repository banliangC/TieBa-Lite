import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { ForumAvatar } from '@/components/ForumBadge';
import { MediaCard } from '@/components/MediaCard';
import { useApp } from '@/store/AppContext';
import { formatCount, RADIUS } from '@/theme/palette';
import type { TiebaMedia, TiebaThread } from '@/types/tieba';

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
      <Text
        numberOfLines={2}
        style={[
          styles.title,
          {
            color: palette.text,
            fontSize: 16.5 * fontMultiplier,
            lineHeight: 23 * fontMultiplier,
          },
        ]}>
        {thread.title}
      </Text>

      {!compact && (
        <Text
          numberOfLines={2}
          style={[
            styles.excerpt,
            {
              color: palette.textSecondary,
              fontSize: 14.5 * fontMultiplier,
              lineHeight: 21 * fontMultiplier,
            },
          ]}>
          {thread.excerpt}
        </Text>
      )}

      {/* Media Preview Grid */}
      {thread.media.length > 0 && !compact && (
        <View style={styles.mediaRow}>
          {thread.media.slice(0, 3).map((item, idx) => (
            <View key={item.id} style={styles.mediaCell}>
              <MediaCard
                media={item}
                height={thread.media.length === 1 ? 148 : 96}
                compact={thread.media.length >= 3}
                onPress={
                  onPressMedia
                    ? () => onPressMedia(thread.media, idx)
                    : undefined
                }
              />
            </View>
          ))}
        </View>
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
