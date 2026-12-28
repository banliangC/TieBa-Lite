import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

const QUICK_ITEMS = [
  '[滑稽]',
  '[笑哭]',
  '[点赞]',
  '[吃瓜]',
  '[捂脸]',
  '[喝茶]',
  '[蹲一个]',
  '[牛啊]',
  '👍',
  '😂',
  '😄',
  '❤️',
  '🔥',
  '☕',
  '🐱',
  '✨',
];

interface EmojiBarProps {
  onInsert: (token: string) => void;
}

export function EmojiBar({ onInsert }: EmojiBarProps) {
  const { palette, triggerHaptic } = useApp();

  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={styles.row}>
      {QUICK_ITEMS.map((item) => (
        <Pressable
          key={item}
          onPress={() => {
            triggerHaptic('light');
            onInsert(item);
          }}
          style={({ pressed }) => [
            styles.chip,
            {
              backgroundColor: palette.inputBg,
              opacity: pressed ? 0.72 : 1,
            },
          ]}>
          <Text style={[styles.text, { color: palette.text }]}>{item}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: {
    gap: 7,
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5.5,
    borderRadius: RADIUS.pill,
  },
  text: {
    fontSize: 13,
    fontWeight: '500',
  },
});
