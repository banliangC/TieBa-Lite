import { Ionicons } from '@expo/vector-icons';
import { Image, type ImageLoadEventData } from 'expo-image';
import React, { type ComponentRef, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Modal,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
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

interface ViewerSlideProps {
  item: TiebaMedia;
  width: number;
  height: number;
  onTap: () => void;
}

function ViewerSlide({ item, width, height, onTap }: ViewerSlideProps) {
  const initialRatio =
    item.aspectRatio && Number.isFinite(item.aspectRatio) && item.aspectRatio > 0
      ? item.aspectRatio
      : 4 / 3;
  const [ratio, setRatio] = useState(initialRatio);

  useEffect(() => {
    setRatio(initialRatio);
  }, [item.uri, initialRatio]);

  const handleLoad = (e: ImageLoadEventData) => {
    const w = e.source?.width ?? 0;
    const h = e.source?.height ?? 0;
    if (w > 0 && h > 0) {
      const next = w / h;
      if (Math.abs(next - ratio) > 0.02) {
        setRatio(next);
      }
    }
  };

  if (!(item.uri && item.type === 'image')) {
    return (
      <Pressable
        onPress={onTap}
        style={[styles.slideCenter, { width, height, paddingHorizontal: 20 }]}>
        <View
          style={[
            styles.previewCard,
            { backgroundColor: item.bgPrimary, maxWidth: Math.min(width - 40, 420) },
          ]}>
          <View
            style={[styles.circleLg, { backgroundColor: item.bgSecondary }]}
          />
          <View style={styles.previewIcon}>
            <Ionicons name={item.icon} size={54} color={item.accent} />
          </View>
          <View style={styles.previewCaption}>
            <Text style={[styles.previewLabel, { color: item.accent }]}>
              {item.label}
            </Text>
            {item.subtitle ? (
              <Text style={[styles.previewSub, { color: item.accent }]}>
                {item.subtitle}
              </Text>
            ) : null}
            <Text style={[styles.demoHint, { color: item.accent }]}>
              演示模式示意图 · 接入真实接口后支持高清原图
            </Text>
          </View>
        </View>
      </Pressable>
    );
  }

  // 超长图（高宽比超过 ~2.6）：按全屏宽度渲染并允许上下滚动浏览，避免缩成一条细线
  const renderedHeight = Math.round(width / Math.max(0.08, ratio));
  const isLongImage = renderedHeight > height * 1.18;

  if (isLongImage) {
    return (
      <ScrollView
        style={{ width, height }}
        contentContainerStyle={styles.longScrollContent}
        maximumZoomScale={3}
        minimumZoomScale={1}
        showsVerticalScrollIndicator={false}
        bouncesZoom>
        <Pressable onPress={onTap} style={{ width }}>
          <Image
            source={{ uri: item.uri }}
            style={{ width, height: renderedHeight }}
            contentFit="contain"
            transition={120}
            onLoad={handleLoad}
          />
        </Pressable>
      </ScrollView>
    );
  }

  // 普通图片：铺满全屏可用尺寸（无圆角框/无边距限制），支持双指放大查看细节
  return (
    <ScrollView
      style={{ width, height }}
      contentContainerStyle={[
        styles.zoomContent,
        { minWidth: width, minHeight: height },
      ]}
      maximumZoomScale={3.5}
      minimumZoomScale={1}
      centerContent
      bouncesZoom
      showsHorizontalScrollIndicator={false}
      showsVerticalScrollIndicator={false}>
      <Pressable
        onPress={onTap}
        style={[styles.slideCenter, { width, height }]}>
        <Image
          source={{ uri: item.uri }}
          style={{ width, height }}
          contentFit="contain"
          transition={120}
          onLoad={handleLoad}
        />
      </Pressable>
    </ScrollView>
  );
}

export function ImageViewerModal({
  visible,
  mediaList,
  initialIndex,
  onClose,
}: ImageViewerModalProps) {
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const listRef = useRef<ComponentRef<typeof FlatList<TiebaMedia>>>(null);
  const safeInitial = Math.min(
    Math.max(0, initialIndex),
    Math.max(0, mediaList.length - 1)
  );
  const [index, setIndex] = useState(safeInitial);

  useEffect(() => {
    setIndex(safeInitial);
    if (visible && mediaList.length > 0) {
      requestAnimationFrame(() => {
        try {
          listRef.current?.scrollToIndex({
            index: safeInitial,
            animated: false,
          });
        } catch {
          // Ignore layout race on first frame.
        }
      });
    }
  }, [safeInitial, visible, mediaList.length]);

  if (!visible || mediaList.length === 0) return null;

  const canPrev = index > 0;
  const canNext = index < mediaList.length - 1;
  const showMulti = mediaList.length > 1;

  const jumpTo = (target: number) => {
    const clamped = Math.min(Math.max(0, target), mediaList.length - 1);
    setIndex(clamped);
    try {
      listRef.current?.scrollToIndex({ index: clamped, animated: true });
    } catch {
      // Ignore out-of-range scroll error.
    }
  };

  const handleMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width <= 0) return;
    const next = Math.round(e.nativeEvent.contentOffset.x / width);
    if (next >= 0 && next < mediaList.length) {
      setIndex(next);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      statusBarTranslucent
      animationType="fade"
      onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <FlatList
          ref={listRef}
          data={mediaList}
          keyExtractor={(item, i) => item.id || `${i}`}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={safeInitial}
          getItemLayout={(_, i) => ({
            length: width,
            offset: width * i,
            index: i,
          })}
          onMomentumScrollEnd={handleMomentumEnd}
          renderItem={({ item }) => (
            <ViewerSlide
              item={item}
              width={width}
              height={height}
              onTap={onClose}
            />
          )}
        />

        {/* Floating top controls */}
        <View
          pointerEvents="box-none"
          style={[
            styles.topBar,
            { top: Math.max(insets.top, 14) + 6 },
          ]}>
          {showMulti ? (
            <View style={styles.counterPill}>
              <Text style={styles.counterText}>
                {index + 1} / {mediaList.length}
              </Text>
            </View>
          ) : (
            <View />
          )}

          <Pressable
            onPress={onClose}
            hitSlop={12}
            style={({ pressed }) => [
              styles.closeCircle,
              { opacity: pressed ? 0.72 : 1 },
            ]}>
            <Ionicons name="close" size={21} color="#FFFFFF" />
          </Pressable>
        </View>

        {/* Minimal floating bottom indicator for multi-image sets */}
        {showMulti && (
          <View
            pointerEvents="box-none"
            style={[
              styles.bottomBar,
              { bottom: Math.max(insets.bottom, 16) + 12 },
            ]}>
            {Platform.OS === 'web' ? (
              <Pressable
                disabled={!canPrev}
                onPress={() => jumpTo(index - 1)}
                style={[styles.edgeArrow, !canPrev && styles.edgeArrowDisabled]}>
                <Ionicons name="chevron-back" size={20} color="#FFFFFF" />
              </Pressable>
            ) : (
              <View style={styles.arrowSpacer} />
            )}

            {mediaList.length <= 9 ? (
              <View style={styles.dotsPill}>
                {mediaList.map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.dot,
                      i === index ? styles.dotActive : styles.dotInactive,
                    ]}
                  />
                ))}
              </View>
            ) : (
              <View style={styles.counterPill}>
                <Text style={styles.counterText}>左右滑动切换图片</Text>
              </View>
            )}

            {Platform.OS === 'web' ? (
              <Pressable
                disabled={!canNext}
                onPress={() => jumpTo(index + 1)}
                style={[styles.edgeArrow, !canNext && styles.edgeArrowDisabled]}>
                <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
              </Pressable>
            ) : (
              <View style={styles.arrowSpacer} />
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: '#000000',
  },
  slideCenter: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  longScrollContent: {
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  counterPill: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(28, 28, 32, 0.68)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
  },
  counterText: {
    color: 'rgba(255, 255, 255, 0.94)',
    fontSize: 13.5,
    fontWeight: '600',
  },
  closeCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(28, 28, 32, 0.68)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomBar: {
    position: 'absolute',
    left: 18,
    right: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dotsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.pill,
    backgroundColor: 'rgba(28, 28, 32, 0.56)',
  },
  dot: {
    borderRadius: 4,
  },
  dotActive: {
    width: 14,
    height: 6,
    backgroundColor: '#FFFFFF',
  },
  dotInactive: {
    width: 6,
    height: 6,
    backgroundColor: 'rgba(255, 255, 255, 0.38)',
  },
  edgeArrow: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(28, 28, 32, 0.68)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  edgeArrowDisabled: {
    opacity: 0.3,
  },
  arrowSpacer: {
    width: 36,
  },
  previewCard: {
    width: '100%',
    height: 340,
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
});
