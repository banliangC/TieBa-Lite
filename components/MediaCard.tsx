import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { RADIUS } from '@/theme/palette';
import type { TiebaMedia } from '@/types/tieba';

interface MediaCardProps {
  media: TiebaMedia;
  height: number;
  compact?: boolean;
  onPress?: () => void;
}

export function MediaCard({ media, height, compact, onPress }: MediaCardProps) {
  const content =
    media.uri && media.type === 'image' ? (
      <Image
        source={{ uri: media.uri }}
        style={[styles.base, { height }]}
        contentFit="cover"
        transition={200}
      />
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
        styles.pressable,
        { opacity: pressed ? 0.88 : 1 },
      ]}>
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    flex: 1,
  },
  base: {
    width: '100%',
    borderRadius: RADIUS.media,
    overflow: 'hidden',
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
