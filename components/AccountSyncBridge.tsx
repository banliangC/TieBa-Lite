import React, { useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  WebView as RNWebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';

import {
  ACCOUNT_SYNC_SCRIPT,
  type AccountSyncPayload,
} from '@/lib/accountSyncScript';
import { MOBILE_SAFARI_UA, TIEBA_HOME_URL } from '@/lib/tiebaWebScripts';

interface AccountSyncBridgeProps {
  onResult: (payload: AccountSyncPayload) => void;
}

const TypedWebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & {
    ref?: React.Ref<{ injectJavaScript: (script: string) => void }>;
  }
>;

/**
 * 一次性无界面同源同步桥：仅在用户主动刷新/登录后挂载 1~2 秒，
 * 复用 WKWebView 自身真实百度登录态请求 /mo/q/newmoindex，拿到结果后立刻卸载。
 * 外层与 containerStyle 均为绝对定位零占位，绝不影响底部导航栏布局。
 */
export function AccountSyncBridge({ onResult }: AccountSyncBridgeProps) {
  const ref = useRef<{ injectJavaScript: (script: string) => void }>(null);
  const doneRef = useRef(false);

  const finish = (payload: AccountSyncPayload) => {
    if (doneRef.current) return;
    doneRef.current = true;
    onResult(payload);
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data) as AccountSyncPayload;
      if (parsed && parsed.type === 'qingba_account_sync') {
        finish(parsed);
      }
    } catch {
      // Ignore unrelated messages.
    }
  };

  return (
    <View pointerEvents="none" style={styles.hiddenOuter}>
      <TypedWebView
        ref={ref}
        source={{ uri: TIEBA_HOME_URL }}
        userAgent={MOBILE_SAFARI_UA}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => {
          ref.current?.injectJavaScript(ACCOUNT_SYNC_SCRIPT);
        }}
        onError={() =>
          finish({
            type: 'qingba_account_sync',
            ok: false,
            needsLogin: false,
            userName: '',
            forums: [],
            error: '同步关注贴吧时网络出错，请稍后重试',
          })
        }
        onMessage={handleMessage}
        containerStyle={styles.hiddenInner}
        style={styles.hiddenInner}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  hiddenOuter: {
    position: 'absolute',
    width: 0,
    height: 0,
    top: -1000,
    left: -1000,
    opacity: 0,
    overflow: 'hidden',
  },
  hiddenInner: {
    flex: 0,
    width: 1,
    height: 1,
  },
});
