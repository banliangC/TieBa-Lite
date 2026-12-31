import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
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
import { ForumAvatar, LevelBadge } from '@/components/ForumBadge';
import { RichTiebaText } from '@/components/RichTiebaText';
import type { LiveWriteResult } from '@/services/tiebaWriteService';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';
import type { ThreadFloor } from '@/types/tieba';

export interface ReplyTarget {
  name: string;
  id?: string;
  userId?: string;
}

interface SubReplySheetProps {
  visible: boolean;
  threadId: string;
  floor: ThreadFloor | null;
  onClose: () => void;
  onSendLiveSubReply?: (
    text: string,
    replyTo?: ReplyTarget
  ) => Promise<LiveWriteResult>;
}

export function SubReplySheet({
  visible,
  threadId,
  floor,
  onClose,
  onSendLiveSubReply,
}: SubReplySheetProps) {
  const {
    palette,
    fontMultiplier,
    addSubReply,
    toggleLikeFloor,
    toggleLikeSubReply,
    triggerHaptic,
  } = useApp();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyTarget | undefined>(undefined);
  const [showEmoji, setShowEmoji] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const isLive = Boolean(onSendLiveSubReply);
  const floorId = floor?.id ?? '';

  useEffect(() => {
    setSendError(null);
    if (!visible) {
      setReplyTo(undefined);
      setShowEmoji(false);
      setSending(false);
    }
  }, [visible, floorId]);

  if (!floor) return null;

  const handleSend = async () => {
    const trimmed = draft.trim();
    if (!trimmed || sending) return;

    if (onSendLiveSubReply) {
      setSending(true);
      setSendError(null);
      try {
        const res = await onSendLiveSubReply(trimmed, replyTo);
        if (res.ok) {
          setDraft('');
          setReplyTo(undefined);
          setShowEmoji(false);
          setSendError(null);
          onClose();
        } else if (!res.needsLogin && !res.needsVerify && !res.needsInstall) {
          setSendError(res.message || '回复未成功，请重试');
        }
      } catch (e) {
        setSendError(e instanceof Error ? e.message : '回复失败，请重试');
      } finally {
        setSending(false);
      }
      return;
    }

    addSubReply(threadId, floor.id, trimmed, replyTo?.name);
    setDraft('');
    setReplyTo(undefined);
  };

  const totalSubCount = Math.max(floor.totalSubReplies, floor.subReplies.length);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.root}>
        <Pressable style={styles.backdrop} onPress={onClose} />

        <View
          style={[
            styles.sheet,
            {
              backgroundColor: palette.surface,
              paddingBottom: Math.max(insets.bottom, 12),
            },
          ]}>
          {/* Grabber */}
          <View style={styles.grabberWrap}>
            <View
              style={[
                styles.grabber,
                { backgroundColor: palette.separator },
              ]}
            />
          </View>

          {/* Header */}
          <View
            style={[
              styles.header,
              { borderBottomColor: palette.separator },
            ]}>
            <Text style={[styles.headerTitle, { color: palette.text }]}>
              第 {floor.floorNumber} 楼 · 共 {totalSubCount} 条楼中楼
            </Text>
            <Pressable
              onPress={onClose}
              hitSlop={10}
              style={[
                styles.closeBtn,
                { backgroundColor: palette.inputBg },
              ]}>
              <Ionicons name="close" size={18} color={palette.textSecondary} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled">
            {/* Parent floor */}
            <View
              style={[
                styles.parentFloor,
                {
                  backgroundColor: palette.surfaceAlt,
                  borderColor: palette.separator,
                },
              ]}>
              <View style={styles.rowBetween}>
                <View style={styles.authorRow}>
                  <ForumAvatar
                    char={floor.author.avatarText}
                    bg={floor.author.avatarBg}
                    uri={floor.author.avatarUrl}
                    size={32}
                    rounded={16}
                  />
                  <View>
                    <View style={styles.nameLine}>
                      <Text
                        style={[styles.authorName, { color: palette.text }]}>
                        {floor.author.nickname}
                      </Text>
                      <LevelBadge level={floor.author.level} />
                      {floor.isLZ && (
                        <View
                          style={[
                            styles.lzTag,
                            { backgroundColor: palette.accentSoft },
                          ]}>
                          <Text
                            style={[
                              styles.lzText,
                              { color: palette.accent },
                            ]}>
                            楼主
                          </Text>
                        </View>
                      )}
                    </View>
                    <Text
                      style={[
                        styles.metaText,
                        { color: palette.textTertiary },
                      ]}>
                      {floor.createdAt} · {floor.location}
                    </Text>
                  </View>
                </View>

                {!isLive && (
                  <Pressable
                    onPress={() => toggleLikeFloor(threadId, floor.id)}
                    style={styles.likeRow}>
                    <Ionicons
                      name={floor.isLiked ? 'heart' : 'heart-outline'}
                      size={16}
                      color={
                        floor.isLiked ? palette.danger : palette.textTertiary
                      }
                    />
                    <Text
                      style={[
                        styles.likeCount,
                        {
                          color: floor.isLiked
                            ? palette.danger
                            : palette.textTertiary,
                        },
                      ]}>
                      {floor.likes}
                    </Text>
                  </Pressable>
                )}
              </View>

              <RichTiebaText
                text={floor.content}
                emojiSize={Math.round(18.5 * fontMultiplier)}
                style={[
                  styles.bodyText,
                  {
                    color: palette.text,
                    fontSize: 15 * fontMultiplier,
                    lineHeight: 22 * fontMultiplier,
                  },
                ]}
              />
            </View>

            {/* Sub-replies */}
            <Text
              style={[
                styles.sectionLabel,
                { color: palette.textSecondary },
              ]}>
              全部楼中楼回复
            </Text>

            {floor.subReplies.length === 0 ? (
              <View style={styles.emptyWrap}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={28}
                  color={palette.textTertiary}
                />
                <Text
                  style={[
                    styles.emptyText,
                    { color: palette.textTertiary },
                  ]}>
                  还没有人补充，来发第一条楼中楼吧
                </Text>
              </View>
            ) : (
              floor.subReplies.map((sr) => (
                <Pressable
                  key={sr.id}
                  onPress={() =>
                    setReplyTo({
                      name: sr.author.nickname,
                      id: sr.id,
                      userId: sr.author.id,
                    })
                  }
                  style={[
                    styles.subItem,
                    { borderBottomColor: palette.separator },
                  ]}>
                  <ForumAvatar
                    char={sr.author.avatarText}
                    bg={sr.author.avatarBg}
                    uri={sr.author.avatarUrl}
                    size={28}
                    rounded={14}
                  />
                  <View style={styles.subContent}>
                    <View style={styles.rowBetween}>
                      <View style={styles.nameLine}>
                        <Text
                          style={[
                            styles.subAuthor,
                            { color: palette.textSecondary },
                          ]}>
                          {sr.author.nickname}
                        </Text>
                        {sr.isLZ && (
                          <View
                            style={[
                              styles.lzTag,
                              { backgroundColor: palette.accentSoft },
                            ]}>
                            <Text
                              style={[
                                styles.lzText,
                                { color: palette.accent },
                              ]}>
                              楼主
                            </Text>
                          </View>
                        )}
                      </View>
                      {!isLive && (
                        <Pressable
                          hitSlop={8}
                          onPress={() =>
                            toggleLikeSubReply(threadId, floor.id, sr.id)
                          }
                          style={styles.likeRow}>
                          <Ionicons
                            name={sr.isLiked ? 'heart' : 'heart-outline'}
                            size={14}
                            color={
                              sr.isLiked
                                ? palette.danger
                                : palette.textTertiary
                            }
                          />
                          <Text
                            style={[
                              styles.likeCountSmall,
                              {
                                color: sr.isLiked
                                  ? palette.danger
                                  : palette.textTertiary,
                              },
                            ]}>
                            {sr.likes}
                          </Text>
                        </Pressable>
                      )}
                    </View>

                    <RichTiebaText
                      text={sr.content}
                      emojiSize={Math.round(17.5 * fontMultiplier)}
                      prefix={
                        sr.replyToName ? (
                          <Text style={{ color: palette.accent }}>
                            回复 {sr.replyToName}：
                          </Text>
                        ) : null
                      }
                      style={[
                        styles.subBody,
                        {
                          color: palette.text,
                          fontSize: 14.5 * fontMultiplier,
                          lineHeight: 20.5 * fontMultiplier,
                        },
                      ]}
                    />
                    <Text
                      style={[
                        styles.metaText,
                        { color: palette.textTertiary },
                      ]}>
                      {sr.createdAt} · 点此回复
                    </Text>
                  </View>
                </Pressable>
              ))
            )}
          </ScrollView>

          {/* Composer */}
          <View
            style={[
              styles.composerBar,
              {
                borderTopColor: palette.separator,
                backgroundColor: palette.surface,
              },
            ]}>
            {sendError ? (
              <Text style={[styles.sendErrorText, { color: palette.danger }]}>
                {sendError}
              </Text>
            ) : null}
            {replyTo && (
              <View style={styles.replyingHint}>
                <Text
                  style={[styles.replyingText, { color: palette.accent }]}>
                  正在回复：{replyTo.name}
                </Text>
                <Pressable onPress={() => setReplyTo(undefined)}>
                  <Text
                    style={[
                      styles.replyingText,
                      { color: palette.textTertiary },
                    ]}>
                    取消
                  </Text>
                </Pressable>
              </View>
            )}
            {showEmoji && (
              <EmojiBar onInsert={(token) => setDraft((prev) => `${prev}${token}`)} />
            )}
            <View style={styles.inputRow}>
              <Pressable
                onPress={() => {
                  triggerHaptic('light');
                  setShowEmoji((v) => !v);
                }}
                disabled={sending}
                hitSlop={6}
                style={[
                  styles.emojiToggle,
                  {
                    backgroundColor: showEmoji
                      ? palette.accentSoft
                      : palette.inputBg,
                  },
                ]}>
                <Ionicons
                  name={showEmoji ? 'happy' : 'happy-outline'}
                  size={20}
                  color={showEmoji ? palette.accent : palette.textSecondary}
                />
              </Pressable>
              <TextInput
                value={draft}
                onChangeText={setDraft}
                editable={!sending}
                placeholder={
                  replyTo
                    ? `回复 ${replyTo.name}...${isLive ? '' : '（本地演示）'}`
                    : `回复第 ${floor.floorNumber} 楼...${isLive ? '' : '（本地演示）'}`
                }
                placeholderTextColor={palette.textTertiary}
                style={[
                  styles.input,
                  {
                    backgroundColor: palette.inputBg,
                    color: palette.text,
                  },
                ]}
                onSubmitEditing={handleSend}
                returnKeyType="send"
              />
              <Pressable
                onPress={handleSend}
                disabled={!draft.trim() || sending}
                style={[
                  styles.sendBtn,
                  {
                    backgroundColor:
                      draft.trim() && !sending
                        ? palette.accent
                        : palette.inputBg,
                  },
                ]}>
                {sending ? (
                  <ActivityIndicator size="small" color={palette.accent} />
                ) : (
                  <Ionicons
                    name="arrow-up"
                    size={18}
                    color={draft.trim() ? '#FFFFFF' : palette.textTertiary}
                  />
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.42)',
  },
  sheet: {
    maxHeight: '82%',
    minHeight: '52%',
    borderTopLeftRadius: RADIUS.sheet,
    borderTopRightRadius: RADIUS.sheet,
    overflow: 'hidden',
  },
  grabberWrap: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 6,
  },
  grabber: {
    width: 38,
    height: 4.5,
    borderRadius: 3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    gap: 12,
  },
  parentFloor: {
    borderRadius: RADIUS.card,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  nameLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  authorName: {
    fontSize: 14,
    fontWeight: '600',
  },
  metaText: {
    fontSize: 11.5,
    marginTop: 1,
  },
  lzTag: {
    paddingHorizontal: 5.5,
    paddingVertical: 1,
    borderRadius: 5,
  },
  lzText: {
    fontSize: 10,
    fontWeight: '700',
  },
  likeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  likeCount: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  likeCountSmall: {
    fontSize: 11.5,
    fontWeight: '500',
  },
  bodyText: {
    fontWeight: '400',
  },
  sectionLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 4,
    paddingHorizontal: 2,
  },
  emptyWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 30,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
  },
  subItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  subContent: {
    flex: 1,
    gap: 4,
  },
  subAuthor: {
    fontSize: 13,
    fontWeight: '600',
  },
  subBody: {
    fontWeight: '400',
  },
  composerBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 6,
  },
  replyingHint: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
  },
  replyingText: {
    fontSize: 12,
    fontWeight: '500',
  },
  sendErrorText: {
    fontSize: 12,
    lineHeight: 17,
    paddingHorizontal: 4,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  emojiToggle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    flex: 1,
    height: 40,
    borderRadius: RADIUS.pill,
    paddingHorizontal: 15,
    fontSize: 14.5,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
