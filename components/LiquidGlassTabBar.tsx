import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import type { Tabs } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useApp } from '@/store/AppContext';

type TabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

interface TabMeta {
  label: string;
  activeIcon: keyof typeof Ionicons.glyphMap;
  inactiveIcon: keyof typeof Ionicons.glyphMap;
}

const TAB_META: Record<string, TabMeta> = {
  index: {
    label: '进吧',
    activeIcon: 'grid',
    inactiveIcon: 'grid-outline',
  },
  messages: {
    label: '消息',
    activeIcon: 'chatbubbles',
    inactiveIcon: 'chatbubbles-outline',
  },
  profile: {
    label: '我的',
    activeIcon: 'person-circle',
    inactiveIcon: 'person-circle-outline',
  },
};

const BAR_PADDING_H = 6;
const BAR_HEIGHT = 64;
const PILL_HEIGHT = 52;

export function LiquidGlassTabBar({
  state,
  emitter,
  navigateToTab,
  insets,
}: TabBarProps) {
  const { palette, unreadCount, triggerHaptic } = useApp();
  const [innerWidth, setInnerWidth] = useState(0);

  const count = state.routes.length;
  const tabWidth = innerWidth > 0 && count > 0 ? innerWidth / count : 0;

  const translateX = useSharedValue(0);

  useEffect(() => {
    if (tabWidth > 0) {
      translateX.value = withSpring(state.index * tabWidth, {
        damping: 20,
        stiffness: 220,
        mass: 0.72,
      });
    }
  }, [state.index, tabWidth, translateX]);

  const indicatorStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
  }));

  const webGlassStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(28px) saturate(190%)',
          WebkitBackdropFilter: 'blur(28px) saturate(190%)',
          boxShadow: palette.isDark
            ? '0 14px 36px rgba(0, 0, 0, 0.52), inset 0 1px 0 rgba(255, 255, 255, 0.22), inset 0 -1px 0 rgba(255, 255, 255, 0.06)'
            : '0 12px 34px rgba(15, 23, 42, 0.14), inset 0 1.5px 0 rgba(255, 255, 255, 0.92), inset 0 -1px 0 rgba(0, 0, 0, 0.04)',
        } as unknown as ViewStyle)
      : undefined;

  const webPillStyle: ViewStyle | undefined =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
          boxShadow: palette.isDark
            ? 'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 4px 12px rgba(0, 0, 0, 0.35)'
            : 'inset 0 1.5px 0 rgba(255, 255, 255, 0.95), 0 4px 14px rgba(0, 122, 255, 0.10)',
        } as unknown as ViewStyle)
      : undefined;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerContainer,
        {
          bottom: Math.max(insets.bottom, 12),
        },
      ]}>
      <View
        style={[
          styles.shadowShell,
          {
            shadowOpacity: palette.isDark ? 0.5 : 0.16,
          },
        ]}>
        <View
          style={[
            styles.glassCapsule,
            {
              backgroundColor: palette.isDark
                ? 'rgba(30, 30, 36, 0.54)'
                : 'rgba(255, 255, 255, 0.56)',
              borderColor: palette.isDark
                ? 'rgba(255, 255, 255, 0.18)'
                : 'rgba(255, 255, 255, 0.82)',
            },
            webGlassStyle,
          ]}>
          {/* Native frosted glass blur layer */}
          {Platform.OS !== 'android' ? (
            <BlurView
              intensity={palette.isDark ? 72 : 84}
              tint={palette.blurTint}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <View
              style={[
                StyleSheet.absoluteFill,
                {
                  backgroundColor: palette.isDark
                    ? 'rgba(28, 28, 32, 0.92)'
                    : 'rgba(250, 250, 252, 0.94)',
                },
              ]}
            />
          )}

          {/* Subtle top specular glass refraction rim */}
          <View
            pointerEvents="none"
            style={[
              styles.specularRim,
              {
                backgroundColor: palette.isDark
                  ? 'rgba(255, 255, 255, 0.20)'
                  : 'rgba(255, 255, 255, 0.88)',
              },
            ]}
          />

          {/* Subtle lower ambient sheen */}
          <View
            pointerEvents="none"
            style={[
              styles.lowerSheen,
              {
                backgroundColor: palette.isDark
                  ? 'rgba(10, 132, 255, 0.06)'
                  : 'rgba(0, 122, 255, 0.03)',
              },
            ]}
          />

          <View
            style={styles.itemsRow}
            onLayout={(e) => setInnerWidth(e.nativeEvent.layout.width)}>
            {/* Sliding liquid glass pill indicator */}
            {tabWidth > 0 && (
              <Animated.View
                pointerEvents="none"
                style={[
                  styles.activePill,
                  {
                    width: tabWidth,
                  },
                  indicatorStyle,
                ]}>
                <View
                  style={[
                    styles.activePillInner,
                    {
                      backgroundColor: palette.isDark
                        ? 'rgba(255, 255, 255, 0.14)'
                        : 'rgba(255, 255, 255, 0.78)',
                      borderColor: palette.isDark
                        ? 'rgba(255, 255, 255, 0.20)'
                        : 'rgba(255, 255, 255, 0.95)',
                    },
                    webPillStyle,
                  ]}
                />
              </Animated.View>
            )}

            {state.routes.map((route, idx) => {
              const focused = state.index === idx;
              const meta = TAB_META[route.name] ?? {
                label: route.name,
                activeIcon: 'ellipse' as const,
                inactiveIcon: 'ellipse-outline' as const,
              };
              const showBadge = route.name === 'messages' && unreadCount > 0;

              const onPress = () => {
                const event = emitter.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!focused && !event.defaultPrevented) {
                  triggerHaptic('light');
                  navigateToTab(route.key);
                }
              };

              const onLongPress = () => {
                emitter.emit({
                  type: 'tabLongPress',
                  target: route.key,
                });
              };

              const iconColor = focused
                ? palette.accent
                : palette.isDark
                ? 'rgba(235, 235, 245, 0.70)'
                : 'rgba(28, 28, 30, 0.58)';

              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="button"
                  accessibilityState={focused ? { selected: true } : {}}
                  accessibilityLabel={meta.label}
                  onPress={onPress}
                  onLongPress={onLongPress}
                  style={({ pressed }) => [
                    styles.tabItem,
                    { transform: [{ scale: pressed ? 0.93 : 1 }] },
                  ]}>
                  <View style={styles.iconBox}>
                    <Ionicons
                      name={focused ? meta.activeIcon : meta.inactiveIcon}
                      size={22}
                      color={iconColor}
                    />
                    {showBadge && (
                      <View
                        style={[
                          styles.badge,
                          {
                            backgroundColor: palette.danger,
                            borderColor: palette.isDark
                              ? 'rgba(30, 30, 36, 0.9)'
                              : 'rgba(255, 255, 255, 0.95)',
                          },
                        ]}>
                        <Text style={styles.badgeText}>
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </Text>
                      </View>
                    )}
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[
                      styles.label,
                      {
                        color: iconColor,
                        fontWeight: focused ? '700' : '500',
                      },
                    ]}>
                    {meta.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
  },
  shadowShell: {
    width: '100%',
    maxWidth: 408,
    borderRadius: 34,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 24,
    elevation: 14,
  },
  glassCapsule: {
    height: BAR_HEIGHT,
    borderRadius: 34,
    borderWidth: 1,
    overflow: 'hidden',
    position: 'relative',
  },
  specularRim: {
    position: 'absolute',
    top: 0,
    left: 22,
    right: 22,
    height: 1.2,
    borderRadius: 1,
  },
  lowerSheen: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: '45%',
  },
  itemsRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: BAR_PADDING_H,
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    left: BAR_PADDING_H,
    top: (BAR_HEIGHT - PILL_HEIGHT) / 2,
    height: PILL_HEIGHT,
    paddingHorizontal: 2,
    justifyContent: 'center',
  },
  activePillInner: {
    flex: 1,
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: 1,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  tabItem: {
    flex: 1,
    height: PILL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
    zIndex: 1,
  },
  iconBox: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -11,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9.5,
    fontWeight: '800',
    lineHeight: 11,
  },
  label: {
    fontSize: 10.5,
    letterSpacing: -0.1,
  },
});
