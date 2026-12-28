import React, { useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  WebView as RNWebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';

import { MOBILE_SAFARI_UA, TIEBA_HOME_URL } from '@/lib/tiebaWebScripts';

export interface MoFloorRaw {
  floorNumber: number;
  author: string;
  content: string;
  createdAt: string;
  images: string[];
}

export interface MoBackfillResult {
  floors: MoFloorRaw[];
  diag: string;
}

export interface TiebaJsonBridgeHandle {
  fetchPath: (path: string) => Promise<Record<string, unknown>>;
  fetchMoFloors: (
    tid: string,
    offset: number,
    onlyLZ: boolean
  ) => Promise<MoBackfillResult>;
}

interface PendingReq {
  resolve: (value: unknown) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

const TypedWebView = RNWebView as unknown as React.ComponentType<
  WebViewProps & {
    ref?: React.Ref<{ injectJavaScript: (script: string) => void }>;
  }
>;

/**
 * 零占位同源请求桥：
 * 1. 自动携带 WKWebView 内真实的百度登录 Cookie 调用 /mg/p/getPbData；
 * 2. 当 pn=1 被百度截断为 20 条时，静默从轻量 /mo/q/m?kz=...&pn=20 按偏移补拉第 21~30 楼，不展示任何原网页。
 */
export function TiebaJsonBridge({
  ref,
}: {
  ref?: React.Ref<TiebaJsonBridgeHandle>;
}) {
  const webRef = useRef<{ injectJavaScript: (script: string) => void }>(null);
  const readyRef = useRef(false);
  const pendingRef = useRef<Map<string, PendingReq>>(new Map());
  const queuedRef = useRef<Array<{ id: string; js: string }>>([]);
  const seqRef = useRef(1);

  const enqueueJs = (
    buildJs: (id: string) => string
  ): Promise<unknown> =>
    new Promise((resolve, reject) => {
      const id = `r${seqRef.current++}`;
      const timer = setTimeout(() => {
        pendingRef.current.delete(id);
        reject(new Error('BRIDGE_TIMEOUT'));
      }, 12000);
      pendingRef.current.set(id, { resolve, reject, timer });
      const js = buildJs(id);
      if (readyRef.current) {
        webRef.current?.injectJavaScript(js);
      } else {
        queuedRef.current.push({ id, js });
      }
    });

  const makeJsonJs = (id: string, path: string) => `
(function() {
  var ID = ${JSON.stringify(id)};
  var PATH = ${JSON.stringify(path)};
  fetch(PATH, {
    method: 'GET',
    credentials: 'include',
    headers: { 'Accept': 'application/json, text/plain, */*' }
  })
  .then(function(res) { return res.text().then(function(t) { return { ok: res.ok, status: res.status, text: t }; }); })
  .then(function(r) {
    if (!r.ok) {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'qingba_bridge_res', id: ID, ok: false, error: 'HTTP ' + r.status }));
      return;
    }
    if (!r.text || r.text.trim().charAt(0) === '<') {
      window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'qingba_bridge_res', id: ID, ok: false, error: 'VERIFY_OR_LOGIN' }));
      return;
    }
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'qingba_bridge_res', id: ID, ok: true, kind: 'json', text: r.text }));
  })
  .catch(function(err) {
    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'qingba_bridge_res', id: ID, ok: false, error: String(err && err.message ? err.message : err) }));
  });
})();
true;`;

  const makeMoJs = (
    id: string,
    tid: string,
    offset: number,
    onlyLZ: boolean
  ) => {
    const cleanTid = tid.replace(/[^\d]/g, '');
    const path = `/mo/q/m?kz=${cleanTid}&pn=${Math.max(0, offset)}&see_lz=${
      onlyLZ ? 1 : 0
    }`;
    return `
(function() {
  var ID = ${JSON.stringify(id)};
  var PATH = ${JSON.stringify(path)};
  function normUrl(u) {
    if (!u) return '';
    u = String(u).trim();
    if (u.indexOf('//') === 0) return 'https:' + u;
    if (u.indexOf('http://') === 0) return 'https://' + u.slice(7);
    if (u.indexOf('https://') === 0) return u;
    return '';
  }
  fetch(PATH, {
    method: 'GET',
    credentials: 'include'
  })
  .then(function(res) { return res.text().then(function(t) { return { ok: res.ok, status: res.status, url: res.url, text: t }; }); })
  .then(function(r) {
    var doc = new DOMParser().parseFromString(r.text || '', 'text/html');
    var nodes = doc.querySelectorAll('div.i');
    var out = [];
    var seenFloor = {};
    for (var i = 0; i < nodes.length && out.length < 25; i++) {
      var el = nodes[i];
      var full = String(el.innerText || el.textContent || '').replace(/\\s+/g, ' ').trim();
      var fm = full.match(/(\\d+)\\s*楼/);
      if (!fm) continue;
      var fnum = parseInt(fm[1], 10);
      if (!fnum || seenFloor[fnum]) continue;
      seenFloor[fnum] = true;

      var imgs = [];
      var imgEls = el.querySelectorAll('img');
      for (var k = 0; k < imgEls.length && imgs.length < 4; k++) {
        var src = normUrl(imgEls[k].getAttribute('src') || imgEls[k].getAttribute('data-src'));
        if (src && src.indexOf('face') === -1 && src.indexOf('emotion') === -1 && src.indexOf('icon') === -1) {
          imgs.push(src);
        }
      }

      var authorEl = el.querySelector('a[href*="/home/"], a[href*="un="], span.g');
      var author = authorEl ? String(authorEl.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 24) : ('吧友 #' + fnum);
      author = author.replace(/\\d+\\s*楼/, '').trim() || ('吧友 #' + fnum);

      var timeEl = el.querySelector('span.b');
      var createdAt = timeEl ? String(timeEl.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 20) : '实时';

      var body = full
        .replace(new RegExp('^' + fnum + '\\s*楼\\s*'), '')
        .replace(/回复\\(\\d+\\)/g, '')
        .replace(/回复/g, '')
        .replace(/赞\\(\\d+\\)/g, '')
        .trim();
      if (body.indexOf(author) === 0) body = body.slice(author.length).trim();
      if (createdAt && body.lastIndexOf(createdAt) !== -1) {
        body = body.slice(0, body.lastIndexOf(createdAt)).trim();
      }
      if (!body && imgs.length === 0) continue;

      out.push({
        floorNumber: fnum,
        author: author,
        content: body.slice(0, 1500),
        createdAt: createdAt,
        images: imgs
      });
    }
    var diag = 'mo(pn=${Math.max(0, offset)}) st=' + r.status + ' len=' + (r.text ? r.text.length : 0) + ' divI=' + nodes.length + ' parsed=' + out.length;
    if (out.length > 0) {
      var minF = out[0].floorNumber;
      var maxF = out[out.length - 1].floorNumber;
      for (var z = 1; z < out.length; z++) {
        if (out[z].floorNumber < minF) minF = out[z].floorNumber;
        if (out[z].floorNumber > maxF) maxF = out[z].floorNumber;
      }
      diag += ' floors=' + minF + '~' + maxF;
    }
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'qingba_bridge_res',
      id: ID,
      ok: true,
      kind: 'mo',
      floors: out,
      diag: diag
    }));
  })
  .catch(function(err) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'qingba_bridge_res',
      id: ID,
      ok: false,
      error: String(err && err.message ? err.message : err)
    }));
  });
})();
true;`;
  };

  useImperativeHandle(ref, () => ({
    fetchPath: (path: string) =>
      enqueueJs((id) => makeJsonJs(id, path)) as Promise<
        Record<string, unknown>
      >,
    fetchMoFloors: (tid: string, offset: number, onlyLZ: boolean) =>
      enqueueJs((id) =>
        makeMoJs(id, tid, offset, onlyLZ)
      ) as Promise<MoBackfillResult>,
  }));

  const handleLoadEnd = () => {
    readyRef.current = true;
    const queue = queuedRef.current.splice(0, queuedRef.current.length);
    queue.forEach((item) => webRef.current?.injectJavaScript(item.js));
  };

  const handleMessage = (event: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(event.nativeEvent.data) as {
        type?: string;
        id?: string;
        ok?: boolean;
        kind?: 'json' | 'mo';
        text?: string;
        floors?: MoFloorRaw[];
        diag?: string;
        error?: string;
      };
      if (msg.type !== 'qingba_bridge_res' || !msg.id) return;
      const pending = pendingRef.current.get(msg.id);
      if (!pending) return;
      clearTimeout(pending.timer);
      pendingRef.current.delete(msg.id);

      if (!msg.ok) {
        pending.reject(new Error(msg.error || 'REQUEST_FAILED'));
        return;
      }

      if (msg.kind === 'mo') {
        pending.resolve({
          floors: Array.isArray(msg.floors) ? msg.floors : [],
          diag: String(msg.diag || ''),
        });
        return;
      }

      if (!msg.text) {
        pending.reject(new Error('EMPTY_JSON'));
        return;
      }
      try {
        pending.resolve(JSON.parse(msg.text) as Record<string, unknown>);
      } catch {
        pending.reject(new Error('INVALID_JSON'));
      }
    } catch {
      // Ignore malformed messages.
    }
  };

  return (
    <View pointerEvents="none" style={styles.hiddenOuter}>
      <TypedWebView
        ref={webRef}
        source={{ uri: TIEBA_HOME_URL }}
        userAgent={MOBILE_SAFARI_UA}
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={handleLoadEnd}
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
