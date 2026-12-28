import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RADIUS } from '@/theme/palette';
import type { TiebaMedia } from '@/types/tieba';

interface ImageViewerModalProps {
  visible: boolean;
  mediaList: TiebaMedia[];
  initialIndex: number;
  onClose: () => void;
}

export function ImageViewerModal({
  visible,
  mediaList,
  initialIndex,
  onClose,
}: ImageViewerModalProps) {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(initialIndex);

  useEffect(() => {
    setIndex(initialIndex);
  }, [initialIndex, visible]);

  const current = mediaList[index];
  if (!current) return null;

  const canPrev = index > 0;
  const canNext = index < mediaList.length - 1;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* Top bar */}
        <View
          style={[
            styles.topBar,
            { paddingTop: Math.max(insets.top, 18) },
          ]}>
          <Text style={styles.counter}>
            {index + 1} / {mediaList.length}
          </Text>
          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={styles.closeCircle}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Center media */}
        <Pressable onPress={onClose} style={styles.stage}>
          <Pressable onPress={() => {}} style={styles.cardWrap}>
            {current.uri && current.type === 'image' ? (
              <Image
                source={{ uri: current.uri }}
                style={styles.realImage}
                contentFit="contain"
              />
            ) : (
              <View
                style={[
                  styles.previewCard,
                  { backgroundColor: current.bgPrimary },
                ]}>
                <View
                  style={[
                    styles.circleLg,
                    { backgroundColor: current.bgSecondary },
                  ]}
                />
                <View style={styles.previewIcon}>
                  <Ionicons
                    name={current.icon}
                    size={54}
                    color={current.accent}
                  />
                </View>
                <View style={styles.previewCaption}>
                  <Text
                    style={[
                      styles.previewLabel,
                      { color: current.accent },
                    ]}>
                    {current.label}
                  </Text>
                  {current.subtitle ? (
                    <Text
                      style={[
                        styles.previewSub,
                        { color: current.accent },
                      ]}>
                      {current.subtitle}
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      styles.demoHint,
                      { color: current.accent },
                    ]}>
                    演示模式示意图 · 接入真实接口后支持高清原图与保存
                  </Text>
                </View>
              </View>
            )}
          </Pressable>
        </Pressable>

        {/* Bottom controls */}
        <View
          style={[
            styles.bottomBar,
            { paddingBottom: Math.max(insets.bottom, 22) },
          ]}>
          <Pressable
            disabled={!canPrev}
            onPress={() => setIndex((i) => Math.max(0, i - 1))}
            style={[styles.navBtn, !canPrev && styles.navBtnDisabled]}>
            <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
            <Text style={styles.navText}>上一张</Text>
          </Pressable>

          <Pressable
            disabled={!canNext}
            onPress={() =>
              setIndex((i) => Math.min(mediaList.length - 1, i + 1))
            }
            style={[styles.navBtn, !canNext && styles.navBtnDisabled]}>
            <Text style={styles.navText}>下一张</Text>
            <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.94)',
    justifyContent: 'space-between',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 12,
  },
  counter: {
    color: 'rgba(255,255,255,0.88)',
    fontSize: 15,
    fontWeight: '600',
  },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stage: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  cardWrap: {
    width: '100%',
    maxWidth: 420,
  },
  realImage: {
    width: '100%',
    height: 360,
    borderRadius: RADIUS.card,
  },
  previewCard: {
    width: '100%',
    height: 310,
    borderRadius: 22,
    padding: 24,
    justifyContent: 'space-between',
    overflow: 'hidden',
    position: 'relative',
  },
  circleLg: {
    position: 'absolute',
    right: -46,
    bottom: -46,
    width: 220,
    height: 220,
    borderRadius: 110,
    opacity: 0.72,
  },
  previewIcon: {
    width: 82,
    height: 82,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.68)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewCaption: {
    gap: 6,
  },
  previewLabel: {
    fontSize: 20,
    fontWeight: '700',
  },
  previewSub: {
    fontSize: 14,
    fontWeight: '500',
    opacity: 0.85,
  },
  demoHint: {
    marginTop: 6,
    fontSize: 12,
    opacity: 0.68,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
    paddingTop: 14,
  },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  navBtnDisabled: {
    opacity: 0.35,
  },
  navText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
});
