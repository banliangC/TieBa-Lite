import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

const QUICK_ITEMS = [
  '😏',
  '😂',
  '👍',
  '🍉',
  '🤦',
  '☕',
  '🤣',
  '🔥',
  '😄',
  '❤️',
  '🤔',
  '😭',
  '😎',
  '🥺',
  '🙏',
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
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: RADIUS.pill,
  },
  text: {
    fontSize: 19,
    lineHeight: 22,
  },
});
