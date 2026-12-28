import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  TiebaWebView,
  type TiebaWebViewHandle,
} from '@/components/TiebaWebView';
import {
  ACCOUNT_SYNC_SCRIPT,
  type AccountSyncPayload,
} from '@/lib/accountSyncScript';
import { BAIDU_LOGIN_URL } from '@/lib/tiebaWebScripts';
import { useApp } from '@/store/AppContext';
import { RADIUS } from '@/theme/palette';

function extractHost(url: string): string {
  try {
    return new URL(url).host || 'wappass.baidu.com';
  } catch {
    return 'wappass.baidu.com';
  }
}

export default function WebLoginScreen() {
  const {
    palette,
    session,
    accountForums,
    applyAccountSync,
    signOutSession,
    updateSettings,
    triggerHaptic,
  } = useApp();
  const insets = useSafeAreaInsets();
  const webRef = useRef<TiebaWebViewHandle>(null);

  const [currentUrl, setCurrentUrl] = useState(BAIDU_LOGIN_URL);
  const [canGoBack, setCanGoBack] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncState, setSyncState] = useState<
    'idle' | 'syncing' | 'done' | 'error'
  >('idle');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const triggeredOnUrlRef = useRef(false);

  const host = extractHost(currentUrl);
  const isHttps = currentUrl.startsWith('https://');
  const onTiebaDomain =
    currentUrl.toLowerCase().includes('tieba.baidu.com') &&
    !currentUrl.toLowerCase().includes('wappass.baidu.com') &&
    !currentUrl.toLowerCase().includes('passport.baidu.com');

  const triggerSyncNow = () => {
    if (Platform.OS === 'web') {
      setSyncState('error');
      setStatusMsg('请在 iPhone 的 Expo Go 中登录并同步关注贴吧。');
      return;
    }
    setSyncState('syncing');
    setStatusMsg('正在读取你百度账号关注的贴吧与等级...');
    webRef.current?.injectJavaScript(ACCOUNT_SYNC_SCRIPT);
  };

  const handleMessage = async (raw: string) => {
    try {
      const parsed = JSON.parse(raw) as AccountSyncPayload;
      if (!parsed || parsed.type !== 'qingba_account_sync') return;
      await applyAccountSync(parsed);
      updateSettings({ dataSource: 'live' });
      if (parsed.ok) {
        setSyncState('done');
        setStatusMsg(
          `同步成功！${
            parsed.userName ? `账号「${parsed.userName}」` : '已登录百度账号'
          } · 共关联 ${parsed.forums.length} 个关注贴吧`
        );
      } else {
        setSyncState('error');
        setStatusMsg(parsed.error || '请先完成登录后再点同步');
        triggeredOnUrlRef.current = false;
      }
    } catch {
      // Ignore unrelated WebView messages.
    }
  };

  const handleNavChange = (nav: {
    url: string;
    canGoBack: boolean;
    loading: boolean;
  }) => {
    setCurrentUrl(nav.url);
    setCanGoBack(nav.canGoBack);
    setLoading(nav.loading);
  };

  const handleLoadEnd = () => {
    setLoading(false);
    // Once Baidu redirects off passport back onto tieba.baidu.com, automatically sync followed forums!
    if (onTiebaDomain && !triggeredOnUrlRef.current && Platform.OS !== 'web') {
      triggeredOnUrlRef.current = true;
      setTimeout(triggerSyncNow, 500);
    }
  };

  const handleLogout = async () => {
    triggeredOnUrlRef.current = false;
    setSyncState('idle');
    setStatusMsg(null);
    await signOutSession();
    webRef.current?.reload();
  };

  return (
    <View style={[styles.screen, { backgroundColor: palette.background }]}>
      {/* iOS Header */}
      <View
        style={[
          styles.header,
          {
            paddingTop: Math.max(insets.top, 12),
            backgroundColor: palette.surface,
            borderBottomColor: palette.separator,
          },
        ]}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={styles.headerAction}>
          <Text style={[styles.cancelText, { color: palette.accent }]}>
            完成
          </Text>
        </Pressable>

        <View style={[styles.urlPill, { backgroundColor: palette.inputBg }]}>
          <Ionicons
            name={isHttps ? 'lock-closed' : 'globe-outline'}
            size={12}
            color={isHttps ? palette.success : palette.textTertiary}
          />
          <Text
            numberOfLines={1}
            style={[styles.urlText, { color: palette.textSecondary }]}>
            {host}
          </Text>
        </View>

        <View style={styles.headerRight}>
          {Platform.OS !== 'web' && (
            <>
              <Pressable
                disabled={!canGoBack}
                onPress={() => webRef.current?.goBack()}
                hitSlop={8}
                style={{ opacity: canGoBack ? 1 : 0.35 }}>
                <Ionicons
                  name="chevron-back"
                  size={21}
                  color={palette.accent}
                />
              </Pressable>
              <Pressable
                onPress={() => webRef.current?.reload()}
                hitSlop={8}>
                <Ionicons name="refresh" size={19} color={palette.accent} />
              </Pressable>
            </>
          )}
        </View>
      </View>

      {/* Status Banner */}
      <View
        style={[
          styles.noticeBar,
          {
            backgroundColor:
              syncState === 'done'
                ? palette.successSoft
                : syncState === 'error'
                ? palette.dangerSoft
                : palette.accentSoft,
            borderBottomColor: palette.separator,
          },
        ]}>
        {syncState === 'syncing' ? (
          <ActivityIndicator size="small" color={palette.accent} />
        ) : (
          <Ionicons
            name={
              syncState === 'done'
                ? 'checkmark-circle'
                : syncState === 'error'
                ? 'alert-circle-outline'
                : 'shield-checkmark-outline'
            }
            size={15}
            color={
              syncState === 'done'
                ? palette.success
                : syncState === 'error'
                ? palette.danger
                : palette.accent
            }
          />
        )}
        <Text
          style={[
            styles.noticeText,
            {
              color:
                syncState === 'done'
                  ? palette.success
                  : syncState === 'error'
                  ? palette.danger
                  : palette.textSecondary,
              fontWeight: syncState === 'done' ? '600' : '400',
            },
          ]}>
          {statusMsg ||
            '请在下方百度官方页面登录账号，登录完成后会自动同步你关注的全部贴吧。'}
        </Text>
      </View>

      {/* Real Baidu Login WebView */}
      <View style={styles.webWrap}>
        <TiebaWebView
          ref={webRef}
          uri={BAIDU_LOGIN_URL}
          onNavigationStateChange={handleNavChange}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={handleLoadEnd}
          onMessage={handleMessage}
        />
        {Platform.OS !== 'web' && loading && (
          <View pointerEvents="none" style={styles.loadingPill}>
            <ActivityIndicator size="small" color={palette.accent} />
          </View>
        )}
      </View>

      {/* Bottom Action Bar */}
      <View
        style={[
          styles.bottomPanel,
          {
            paddingBottom: Math.max(insets.bottom, 12),
            backgroundColor: palette.surface,
            borderTopColor: palette.separator,
          },
        ]}>
        <View style={styles.btnRow}>
          {session.isLoggedIn && (
            <Pressable
              onPress={handleLogout}
              style={[
                styles.logoutBtn,
                { backgroundColor: palette.dangerSoft },
              ]}>
              <Text style={[styles.logoutText, { color: palette.danger }]}>
                退出
              </Text>
            </Pressable>
          )}

          {syncState === 'done' ? (
            <Pressable
              onPress={() => {
                triggerHaptic('success');
                router.back();
              }}
              style={[styles.saveBtn, { backgroundColor: palette.success }]}>
              <Ionicons name="checkmark" size={17} color="#FFFFFF" />
              <Text style={styles.saveText}>
                回「进吧」查看 {accountForums.length} 个关注吧
              </Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                triggerHaptic('light');
                triggerSyncNow();
              }}
              style={[styles.saveBtn, { backgroundColor: palette.accent }]}>
              <Ionicons name="sync-outline" size={17} color="#FFFFFF" />
              <Text style={styles.saveText}>
                {syncState === 'syncing'
                  ? '正在同步关注贴吧...'
                  : '我已登录，立即同步关注吧'}
              </Text>
            </Pressable>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerAction: {
    minWidth: 46,
  },
  cancelText: {
    fontSize: 16,
    fontWeight: '600',
  },
  urlPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 32,
    paddingHorizontal: 10,
    borderRadius: RADIUS.pill,
  },
  urlText: {
    fontSize: 12.5,
    fontWeight: '500',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minWidth: 46,
    justifyContent: 'flex-end',
  },
  noticeBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  noticeText: {
    flex: 1,
    fontSize: 12,
    lineHeight: 16.5,
  },
  webWrap: {
    flex: 1,
    position: 'relative',
  },
  loadingPill: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255,255,255,0.88)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bottomPanel: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 10,
  },
  btnRow: {
    flexDirection: 'row',
    gap: 9,
  },
  logoutBtn: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADIUS.control,
    justifyContent: 'center',
  },
  logoutText: {
    fontSize: 14,
    fontWeight: '700',
  },
  saveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: RADIUS.control,
  },
  saveText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
});
