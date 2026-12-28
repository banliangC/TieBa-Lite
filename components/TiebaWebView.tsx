import React, { useImperativeHandle, useRef } from 'react';
import { StyleSheet } from 'react-native';
import {
  WebView as RNWebView,
  type WebViewMessageEvent,
  type WebViewNavigation,
  type WebViewProps,
} from 'react-native-webview';

import { MOBILE_SAFARI_UA } from '@/lib/tiebaWebScripts';

export interface TiebaWebViewHandle {
  goBack: () => void;
  reload: () => void;
  injectJavaScript: (script: string) => void;
}

export interface TiebaWebViewProps {
  uri: string;
  onNavigationStateChange: (info: {
    url: string;
    canGoBack: boolean;
    loading: boolean;
  }) => void;
  onLoadStart: () => void;
  onLoadEnd: () => void;
  onMessage?: (data: string) => void;
  ref?: React.Ref<TiebaWebViewHandle>;
}

const TypedWebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & {
    ref?: React.Ref<{
      goBack: () => void;
      reload: () => void;
      injectJavaScript: (script: string) => void;
    }>;
  }
>;

export function TiebaWebView({
  uri,
  onNavigationStateChange,
  onLoadStart,
  onLoadEnd,
  onMessage,
  ref,
}: TiebaWebViewProps) {
  const innerRef = useRef<{
    goBack: () => void;
    reload: () => void;
    injectJavaScript: (script: string) => void;
  }>(null);

  useImperativeHandle(ref, () => ({
    goBack: () => innerRef.current?.goBack(),
    reload: () => innerRef.current?.reload(),
    injectJavaScript: (script: string) =>
      innerRef.current?.injectJavaScript(script),
  }));

  return (
    <TypedWebView
      ref={innerRef}
      source={{ uri }}
      userAgent={MOBILE_SAFARI_UA}
      onNavigationStateChange={(navState: WebViewNavigation) =>
        onNavigationStateChange({
          url: navState.url || uri,
          canGoBack: Boolean(navState.canGoBack),
          loading: Boolean(navState.loading),
        })
      }
      onLoadStart={onLoadStart}
      onLoadEnd={onLoadEnd}
      onMessage={(e: WebViewMessageEvent) => onMessage?.(e.nativeEvent.data)}
      sharedCookiesEnabled
      thirdPartyCookiesEnabled
      javaScriptEnabled
      domStorageEnabled
      startInLoadingState
      containerStyle={styles.webview}
      style={styles.webview}
    />
  );
}

const styles = StyleSheet.create({
  webview: {
    flex: 1,
  },
});
