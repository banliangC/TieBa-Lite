import React, { useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  WebView as RNWebView,
  type WebViewMessageEvent,
  type WebViewNavigation,
  type WebViewProps,
} from 'react-native-webview';

import {
  buildExtractorScript,
  MOBILE_SAFARI_UA,
} from '@/lib/tiebaWebScripts';

export interface LiveForumRaw {
  kw: string;
  name: string;
  hint: string;
}

export interface LiveThreadRaw {
  tid: string;
  title: string;
  excerpt: string;
  author: string;
  createdAt: string;
  repliesCount: number;
  forumName: string;
  images: string[];
  isPinned: boolean;
  isElite: boolean;
}

export interface LiveFloorRaw {
  floorNumber: number;
  author: string;
  content: string;
  createdAt: string;
  images: string[];
}

export interface LiveThreadDetailRaw {
  title: string;
  forumName: string;
  floors: LiveFloorRaw[];
  images: string[];
}

export interface LiveExtractPayload {
  type: 'tieba_extract';
  mode: 'home' | 'forum' | 'thread' | 'search';
  url: string;
  needsUserAction: boolean;
  reason: string;
  userName?: string;
  forums: LiveForumRaw[];
  threads: LiveThreadRaw[];
  threadDetail: LiveThreadDetailRaw | null;
}

export interface LiveTiebaWebViewHandle {
  goBack: () => void;
  reload: () => void;
  reExtract: () => void;
}

export interface LiveTiebaWebViewProps {
  uri: string;
  mode: 'home' | 'forum' | 'thread' | 'search';
  hidden?: boolean;
  onExtract: (payload: LiveExtractPayload) => void;
  onNavigationStateChange?: (info: {
    url: string;
    canGoBack: boolean;
    loading: boolean;
  }) => void;
  ref?: React.Ref<LiveTiebaWebViewHandle>;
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

export function LiveTiebaWebView({
  uri,
  mode,
  hidden,
  onExtract,
  onNavigationStateChange,
  ref,
}: LiveTiebaWebViewProps) {
  const innerRef = useRef<{
    goBack: () => void;
    reload: () => void;
    injectJavaScript: (script: string) => void;
  }>(null);

  useImperativeHandle(ref, () => ({
    goBack: () => innerRef.current?.goBack(),
    reload: () => innerRef.current?.reload(),
    reExtract: () =>
      innerRef.current?.injectJavaScript(buildExtractorScript(mode)),
  }));

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const parsed = JSON.parse(event.nativeEvent.data) as LiveExtractPayload;
      if (parsed && parsed.type === 'tieba_extract') {
        onExtract(parsed);
      }
    } catch {
      // Ignore malformed bridge messages.
    }
  };

  // CRITICAL: react-native-webview wraps its WebView in an outer View with { flex: 1 }.
  // When hidden, both our wrapper AND containerStyle MUST be absolute & zero-flex,
  // otherwise it pushes the app and bottom NativeTabs bar into the upper half of the screen!
  return (
    <View
      pointerEvents={hidden ? 'none' : 'auto'}
      style={hidden ? styles.hiddenWrap : styles.fullWrap}>
      <TypedWebView
        ref={innerRef}
        source={{ uri }}
        userAgent={MOBILE_SAFARI_UA}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        javaScriptEnabled
        domStorageEnabled
        startInLoadingState={!hidden}
        onLoadEnd={() => {
          innerRef.current?.injectJavaScript(buildExtractorScript(mode));
        }}
        onError={() => {
          onExtract({
            type: 'tieba_extract',
            mode,
            url: uri,
            needsUserAction: false,
            reason: '网络请求失败，请检查手机网络后点刷新，或切到原网页重试',
            forums: [],
            threads: [],
            threadDetail: null,
          });
        }}
        onNavigationStateChange={(nav: WebViewNavigation) =>
          onNavigationStateChange?.({
            url: nav.url || uri,
            canGoBack: Boolean(nav.canGoBack),
            loading: Boolean(nav.loading),
          })
        }
        onMessage={handleMessage}
        containerStyle={hidden ? styles.hiddenInner : styles.fullWrap}
        style={hidden ? styles.hiddenInner : styles.fullWrap}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fullWrap: {
    flex: 1,
  },
  hiddenWrap: {
    position: 'absolute',
    width: 1,
    height: 1,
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
