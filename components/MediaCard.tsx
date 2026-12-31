import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageLoadEventData } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';
import type { TiebaMedia } from '@/types/tieba';

interface MediaCardProps {
  media: TiebaMedia;
  height?: number;
  naturalRatio?: boolean;
  fit?: 'cover' | 'contain';
  fillParent?: boolean;
  overlayCount?: number;
  compact?: boolean;
  onPress?: () => void;
}

export function MediaCard({
  media,
  height = 180,
  naturalRatio = false,
  fit = 'contain',
  fillParent = false,
  overlayCount = 0,
  compact,
  onPress,
}: MediaCardProps) {
  const { palette } = useApp();
  const initialRatio =
    media.aspectRatio && Number.isFinite(media.aspectRatio) && media.aspectRatio > 0
      ? media.aspectRatio
      : 4 / 3;
  const [ratio, setRatio] = useState(initialRatio);

  useEffect(() => {
    setRatio(initialRatio);
  }, [media.uri, initialRatio]);

  const handleLoad = (e: ImageLoadEventData) => {
    if (!naturalRatio) return;
    const w = e.source?.width ?? 0;
    const h = e.source?.height ?? 0;
    if (w > 0 && h > 0) {
      const next = w / h;
      if (Math.abs(next - ratio) > 0.02) {
        setRatio(next);
      }
    }
  };

  // 超长图（高度超过宽度约 3 倍）在帖内限制预览比例并标出「长图」，点开可按全宽上下滚动看完整图
  const isUltraLong = naturalRatio && ratio < 0.34;
  const displayRatio = isUltraLong
    ? 0.48
    : Math.min(3.2, Math.max(0.34, ratio));

  const content =
    media.uri && media.type === 'image' ? (
      naturalRatio ? (
        <View
          style={[
            styles.base,
            {
              aspectRatio: displayRatio,
              backgroundColor: palette.inputBg,
            },
          ]}>
          <Image
            source={{ uri: media.uri }}
            style={styles.fillImage}
            contentFit={isUltraLong ? 'cover' : 'contain'}
            contentPosition={isUltraLong ? 'top' : 'center'}
            cachePolicy="memory-disk"
            transition={0}
            onLoad={handleLoad}
          />
          {isUltraLong ? (
            <View style={styles.longBadge}>
              <Text style={styles.longBadgeText}>长图</Text>
            </View>
          ) : null}
        </View>
      ) : (
        <View
          style={[
            styles.base,
            fillParent ? styles.fillParent : { height },
            { backgroundColor: palette.inputBg },
          ]}>
          <Image
            source={{ uri: media.uri }}
            style={styles.fillImage}
            contentFit={fit}
            cachePolicy="memory-disk"
            transition={0}
          />
          {overlayCount > 0 ? (
            <View style={styles.moreOverlay}>
              <Text style={styles.moreOverlayText}>+{overlayCount}</Text>
            </View>
          ) : null}
        </View>
      )
    ) : (
      <View
        style={[
          styles.base,
          styles.photoCard,
          {
            height,
            backgroundColor: media.bgPrimary,
          },
        ]}>
        {/* Decorative layered circles for an editorial iOS illustration feel */}
        <View
          style={[
            styles.blobLarge,
            { backgroundColor: media.bgSecondary },
          ]}
        />
        <View
          style={[
            styles.blobSmall,
            { backgroundColor: media.accent, opacity: 0.12 },
          ]}
        />
        <View style={styles.iconWrap}>
          <Ionicons
            name={media.icon}
            size={compact ? 24 : 32}
            color={media.accent}
          />
        </View>
        {!compact && (
          <View style={styles.captionWrap}>
            <Text
              numberOfLines={1}
              style={[styles.label, { color: media.accent }]}>
              {media.label}
            </Text>
            {media.subtitle ? (
              <Text
                numberOfLines={1}
                style={[styles.subtitle, { color: media.accent }]}>
                {media.subtitle}
              </Text>
            ) : null}
          </View>
        )}
      </View>
    );

  if (!onPress) return content;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        naturalRatio ? styles.pressableFull : styles.pressable,
        { opacity: pressed ? 0.9 : 1 },
      ]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
  pressableFull: {
    width: '100%',
  },
  base: {
    width: '100%',
    borderRadius: RADIUS.media,
    overflow: 'hidden',
  },
  fillImage: {
    width: '100%',
    height: '100%',
  },
  fillParent: {
    width: '100%',
    height: '100%',
  },
  moreOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreOverlayText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  longBadge: {
    position: 'absolute',
    right: 8,
    bottom: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.62)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  longBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  photoCard: {
    padding: 12,
    justifyContent: 'space-between',
    position: 'relative',
  },
  blobLarge: {
    position: 'absolute',
    right: -24,
    bottom: -30,
    width: 130,
    height: 130,
    borderRadius: 65,
    opacity: 0.65,
  },
  blobSmall: {
    position: 'absolute',
    left: -18,
    top: -18,
    width: 78,
    height: 78,
    borderRadius: 39,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.62)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionWrap: {
    gap: 2,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
  },
  subtitle: {
    fontSize: 11,
    fontWeight: '500',
    opacity: 0.78,
  },
});
