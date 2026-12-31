import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import type { LiveWriteResult } from '@/services/tiebaWriteService';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

interface LiveComposeModalProps {
  visible: boolean;
  forumName: string;
  forumId: string;
  onClose: () => void;
  onSubmit: (params: {
    title: string;
    content: string;
  }) => Promise<LiveWriteResult>;
  onSuccess: (res: LiveWriteResult) => void;
}

export function LiveComposeModal({
  visible,
  forumName,
  forumId,
  onClose,
  onSubmit,
  onSuccess,
}: LiveComposeModalProps) {
  const { palette, triggerHaptic } = useApp();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [showEmoji, setShowEmoji] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setErrorMsg(null);
    }
  }, [visible]);

  const canSubmit =
    !submitting && title.trim().length > 0 && content.trim().length > 0;

  const handlePublish = async () => {
    if (!canSubmit) return;
    if (!forumId) {
      setErrorMsg('正在获取本吧信息，请稍等片刻后重试');
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await onSubmit({
        title: title.trim(),
        content: content.trim(),
      });
      if (res.ok) {
        triggerHaptic('success');
        setTitle('');
        setContent('');
        setShowEmoji(false);
        setErrorMsg(null);
        onClose();
        onSuccess(res);
        return;
      }

      if (res.needsInstall) {
        Alert.alert('需要安装新版清吧', res.message, [
          { text: '知道了', style: 'cancel' },
        ]);
        return;
      }

      if (res.needsLogin) {
        Alert.alert('需要登录百度账号', res.message, [
          { text: '取消', style: 'cancel' },
          {
            text: '去登录',
            onPress: () => {
              onClose();
              router.push('/login');
            },
          },
        ]);
        return;
      }

      if (res.needsVerify) {
        const officialUrl = `https://tieba.baidu.com/f?kw=${encodeURIComponent(
          forumName
        )}`;
        Alert.alert('需要安全验证', res.message, [
          { text: '取消', style: 'cancel' },
          {
            text: '去官方页发帖',
            onPress: () => {
              void WebBrowser.openBrowserAsync(officialUrl);
            },
          },
        ]);
        return;
      }

      setErrorMsg(res.message || '发帖未成功，请稍后重试');
    } catch (e) {
      setErrorMsg(e instanceof Error ? e.message : '发帖失败，请稍后重试');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => {
        if (!submitting) onClose();
      }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.container, { backgroundColor: palette.background }]}>
        <View
          style={[
            styles.header,
            {
              paddingTop: Platform.OS === 'ios' ? 16 : Math.max(insets.top, 16),
              backgroundColor: palette.surface,
              borderBottomColor: palette.separator,
            },
          ]}>
          <Pressable
            onPress={() => {
              if (!submitting) onClose();
            }}
            disabled={submitting}
            hitSlop={10}>
            <Text style={[styles.cancelText, { color: palette.textSecondary }]}>
              取消
            </Text>
          </Pressable>
          <View style={styles.titleCenter}>
            <Text style={[styles.headerTitle, { color: palette.text }]}>
              发布新帖
            </Text>
            <Text style={[styles.headerSub, { color: palette.textTertiary }]}>
              {forumName}吧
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
            {submitting ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text
                style={[
                  styles.publishText,
                  {
                    color: canSubmit ? '#FFFFFF' : palette.textTertiary,
                  },
                ]}>
                发布
              </Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={styles.body}
          keyboardShouldPersistTaps="handled">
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
              editable={!submitting}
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
              placeholder="分享你的想法、问题或经验..."
              placeholderTextColor={palette.textTertiary}
              editable={!submitting}
              style={[styles.contentInput, { color: palette.text }]}
              multiline
              textAlignVertical="top"
            />

            <View
              style={[
                styles.toolbar,
                { borderTopColor: palette.separator },
              ]}>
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
              <Text style={[styles.charCount, { color: palette.textTertiary }]}>
                {content.length} 字
              </Text>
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

          {errorMsg ? (
            <View
              style={[
                styles.errorBox,
                { backgroundColor: 'rgba(239, 68, 68, 0.1)' },
              ]}>
              <Ionicons
                name="alert-circle-outline"
                size={16}
                color={palette.danger}
              />
              <Text style={[styles.errorText, { color: palette.danger }]}>
                {errorMsg}
              </Text>
            </View>
          ) : null}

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
              内容将通过原生贴吧协议直接发布到「{forumName}吧」。若百度要求安全验证，会提示你在官方页面完成确认。暂不支持在发帖时直接上传图片。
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
    minWidth: 58,
    height: 31,
    paddingHorizontal: 14,
    borderRadius: RADIUS.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  publishText: {
    fontSize: 14,
    fontWeight: '700',
  },
  body: {
    padding: 16,
    gap: 14,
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
    minHeight: 190,
  },
  toolbar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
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
  charCount: {
    fontSize: 12,
    fontWeight: '500',
  },
  emojiDrawer: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: RADIUS.control,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    lineHeight: 19,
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
