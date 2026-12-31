import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useApp } from '@/store/AppContext';

interface ForumAvatarProps {
  char: string;
  bg: string;
  uri?: string;
  size?: number;
  rounded?: number;
}

export function ForumAvatar({
  char,
  bg,
  uri,
  size = 44,
  rounded,
}: ForumAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [uri]);

  const borderRadius = rounded ?? Math.round(size * 0.28);
  const showImage = Boolean(uri && uri.startsWith('http') && !imgFailed);

  return (
    <View
      style={[
        styles.avatar,
        {
          width: size,
          height: size,
          borderRadius,
          backgroundColor: bg,
          overflow: 'hidden',
        },
      ]}>
      {showImage ? (
        <Image
          source={{ uri }}
          style={{ width: size, height: size, borderRadius }}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={0}
          onError={() => setImgFailed(true)}
        />
      ) : (
        <Text
          style={[
            styles.avatarChar,
            { fontSize: Math.round(size * 0.44) },
          ]}>
          {char}
        </Text>
      )}
    </View>
  );
}

interface LevelBadgeProps {
  level: number;
  highlight?: boolean;
}

export function LevelBadge({ level, highlight }: LevelBadgeProps) {
  const { palette } = useApp();
  const isHigh = highlight || level >= 10;
  return (
    <View
      style={[
        styles.levelPill,
        {
          backgroundColor: isHigh ? palette.goldSoft : palette.accentSoft,
        },
      ]}>
      <Text
        style={[
          styles.levelText,
          { color: isHigh ? palette.gold : palette.accent },
        ]}>
        Lv.{level}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarChar: {
    color: '#FFFFFF',
    fontWeight: '700',
    includeFontPadding: false,
  },
  levelPill: {
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 6,
  },
  levelText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
});
