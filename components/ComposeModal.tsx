import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmojiBar } from '@/components/EmojiBar';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';
import type { TiebaForum, TiebaMedia, TiebaThread } from '@/types/tieba';

interface ComposeModalProps {
  visible: boolean;
  forum: TiebaForum;
  onClose: () => void;
  onCreated?: (thread: TiebaThread) => void;
}

export function ComposeModal({
  visible,
  forum,
  onClose,
  onCreated,
}: ComposeModalProps) {
  const { palette, addThread, triggerHaptic } = useApp();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [selectedTag, setSelectedTag] = useState<string | undefined>(
    forum.tags[0]
  );
  const [photos, setPhotos] = useState<TiebaMedia[]>([]);
  const [showEmoji, setShowEmoji] = useState(false);
  const [pickerHint, setPickerHint] = useState<string | null>(null);

  const canSubmit = title.trim().length > 0 && content.trim().length > 0;

  const handlePickPhotos = async () => {
    setPickerHint(null);
    const remaining = 4 - photos.length;
    if (remaining <= 0) {
      setPickerHint('最多可添加 4 张配图');
      return;
    }

    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        setPickerHint('请在系统设置中允许访问相册');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remaining,
        quality: 0.85,
      });
      if (result.canceled || !result.assets.length) return;
      triggerHaptic('light');
      const next: TiebaMedia[] = result.assets.map((asset, idx) => ({
        id: `img-local-${Date.now()}-${idx}`,
        type: 'image',
        uri: asset.uri,
        label: `配图 ${photos.length + idx + 1}`,
        bgPrimary: palette.surfaceAlt,
        bgSecondary: palette.inputBg,
        accent: palette.text,
        icon: 'camera',
        aspectRatio:
          asset.width && asset.height ? asset.width / asset.height : 4 / 3,
      }));
      setPhotos((prev) => [...prev, ...next].slice(0, 4));
    } catch {
      setPickerHint('当前环境暂不支持打开相册');
    }
  };

  const handlePublish = () => {
    if (!canSubmit) return;
    const created = addThread({
      forumId: forum.id,
      title,
      content,
      tags: selectedTag ? [selectedTag] : [],
      media: photos,
    });
    setTitle('');
    setContent('');
    setPhotos([]);
    setShowEmoji(false);
    setPickerHint(null);
    onClose();
    if (created && onCreated) {
      onCreated(created);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.container, { backgroundColor: palette.background }]}>
        {/* iOS Modal Header */}
        <View
          style={[
            styles.header,
            {
              paddingTop: Platform.OS === 'ios' ? 16 : Math.max(insets.top, 16),
              backgroundColor: palette.surface,
              borderBottomColor: palette.separator,
            },
          ]}>
          <Pressable onPress={onClose} hitSlop={10}>
            <Text style={[styles.cancelText, { color: palette.textSecondary }]}>
              取消
            </Text>
          </Pressable>
          <View style={styles.titleCenter}>
            <Text style={[styles.headerTitle, { color: palette.text }]}>
              发布新帖
            </Text>
            <Text
              style={[styles.headerSub, { color: palette.textTertiary }]}>
              {forum.name}吧 · 演示模式
            </Text>
          </View>
          <Pressable
            onPress={handlePublish}
            disabled={!canSubmit}
            style={[
              styles.publishBtn,
              {
                backgroundColor: canSubmit ? palette.accent : palette.inputBg,
              },
            ]}>
            <Text
              style={[
                styles.publishText,
                {
                  color: canSubmit ? '#FFFFFF' : palette.textTertiary,
                },
              ]}>
              发布
            </Text>
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled">
          {/* Card */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: palette.surface,
                borderColor: palette.separator,
              },
            ]}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="起一个清晰的标题"
              placeholderTextColor={palette.textTertiary}
              style={[
                styles.titleInput,
                {
                  color: palette.text,
                  borderBottomColor: palette.separator,
                },
              ]}
              maxLength={60}
            />
            <TextInput
              value={content}
              onChangeText={setContent}
              placeholder="分享你的想法、攻略或问题...（发布后将保存在本地演示列表中）"
              placeholderTextColor={palette.textTertiary}
              style={[styles.contentInput, { color: palette.text }]}
              multiline
              textAlignVertical="top"
            />

            {/* Selected Photo Grid */}
            {photos.length > 0 && (
              <View style={styles.photoGrid}>
                {photos.map((photo) => (
                  <View key={photo.id} style={styles.photoItem}>
                    <Image
                      source={{ uri: photo.uri }}
                      style={styles.photoThumb}
                      contentFit="cover"
                    />
                    <Pressable
                      onPress={() =>
                        setPhotos((prev) =>
                          prev.filter((item) => item.id !== photo.id)
                        )
                      }
                      style={styles.removePhotoBtn}>
                      <Ionicons name="close" size={14} color="#FFFFFF" />
                    </Pressable>
                  </View>
                ))}
              </View>
            )}

            {/* Quick Toolbar */}
            <View
              style={[
                styles.toolbar,
                { borderTopColor: palette.separator },
              ]}>
              <Pressable onPress={handlePickPhotos} style={styles.toolBtn}>
                <Ionicons
                  name="image-outline"
                  size={20}
                  color={palette.accent}
                />
                <Text style={[styles.toolText, { color: palette.accent }]}>
                  相册 ({photos.length}/4)
                </Text>
              </Pressable>

              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setShowEmoji((v) => !v);
                }}
                style={styles.toolBtn}>
                <Ionicons
                  name={showEmoji ? 'happy' : 'happy-outline'}
                  size={20}
                  color={showEmoji ? palette.accent : palette.textSecondary}
                />
                <Text
                  style={[
                    styles.toolText,
                    {
                      color: showEmoji
                        ? palette.accent
                        : palette.textSecondary,
                    },
                  ]}>
                  表情
                </Text>
              </Pressable>
            </View>

            {showEmoji && (
              <View
                style={[
                  styles.emojiDrawer,
                  { borderTopColor: palette.separator },
                ]}>
                <EmojiBar
                  onInsert={(token) => setContent((prev) => `${prev}${token}`)}
                />
              </View>
            )}
          </View>

          {pickerHint ? (
            <Text style={[styles.hintWarn, { color: palette.warning }]}>
              {pickerHint}
            </Text>
          ) : null}

          {/* Tag selector */}
          <View style={styles.tagSection}>
            <Text
              style={[styles.tagLabel, { color: palette.textSecondary }]}>
              选择话题标签
            </Text>
            <View style={styles.tagWrap}>
              {forum.tags.map((tag) => {
                const active = selectedTag === tag;
                return (
                  <Pressable
                    key={tag}
                    onPress={() => setSelectedTag(active ? undefined : tag)}
                    style={[
                      styles.tagPill,
                      {
                        backgroundColor: active
                          ? palette.accent
                          : palette.surface,
                        borderColor: active
                          ? palette.accent
                          : palette.separator,
                      },
                    ]}>
                    <Text
                      style={[
                        styles.tagPillText,
                        {
                          color: active ? '#FFFFFF' : palette.textSecondary,
                        },
                      ]}>
                      # {tag}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View
            style={[
              styles.hintBox,
              { backgroundColor: palette.accentSoft },
            ]}>
            <Ionicons
              name="information-circle-outline"
              size={17}
              color={palette.accent}
            />
            <Text style={[styles.hintText, { color: palette.textSecondary }]}>
              帖子与所选相册配图都会立刻出现在「{forum.name}吧」与「我的发布」里（仅本地演示保存，不会上传网络）。
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '500',
  },
  titleCenter: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 16.5,
    fontWeight: '700',
  },
  headerSub: {
    fontSize: 11,
    marginTop: 1,
  },
  publishBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6.5,
    borderRadius: RADIUS.pill,
  },
  publishText: {
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    padding: 16,
    gap: 16,
  },
  card: {
    borderRadius: RADIUS.card,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  titleInput: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 17,
    fontWeight: '600',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  contentInput: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 15.5,
    lineHeight: 23,
    minHeight: 160,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 14,
    paddingBottom: 12,
  },
  photoItem: {
    width: 78,
    height: 78,
    borderRadius: 10,
    overflow: 'hidden',
    position: 'relative',
  },
  photoThumb: {
    width: '100%',
    height: '100%',
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.58)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  toolBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  toolText: {
    fontSize: 13.5,
    fontWeight: '600',
  },
  emojiDrawer: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  hintWarn: {
    fontSize: 12.5,
    paddingHorizontal: 4,
    marginTop: -6,
  },
  tagSection: {
    gap: 10,
  },
  tagLabel: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 2,
  },
  tagWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagPill: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.pill,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tagPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  hintBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    padding: 12,
    borderRadius: RADIUS.control,
  },
  hintText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
  },
});
