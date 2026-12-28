import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useApp } from '@/store/AppContext';

export interface SegmentOption<T extends string> {
  key: T;
  label: string;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { palette, triggerHaptic } = useApp();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.inputBg,
        },
      ]}>
      {options.map((opt) => {
        const active = opt.key === value;
        return (
          <Pressable
            key={opt.key}
            onPress={() => {
              if (!active) {
                triggerHaptic('light');
                onChange(opt.key);
              }
            }}
            style={[
              styles.segment,
              active && [
                styles.segmentActive,
                {
                  backgroundColor: palette.isDark ? '#3A3A3C' : '#FFFFFF',
                },
              ],
            ]}>
            <Text
              numberOfLines={1}
              style={[
                styles.label,
                {
                  color: active ? palette.text : palette.textSecondary,
                  fontWeight: active ? '600' : '500',
                },
              ]}>
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 2.5,
  },
  segment: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  segmentActive: {
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  label: {
    fontSize: 13,
  },
});
