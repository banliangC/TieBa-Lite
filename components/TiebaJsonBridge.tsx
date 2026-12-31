import React, { useImperativeHandle, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  WebView as RNWebView,
  type WebViewMessageEvent,
  type WebViewProps,
} from 'react-native-webview';

import { MOBILE_SAFARI_UA } from '@/lib/tiebaWebScripts';

const TIEBA_BRIDGE_URL = 'https://tieba.baidu.com/dc/common/tbs';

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

export interface LiveWriteResult {
  ok: boolean;
  message: string;
  needsLogin?: boolean;
  needsVerify?: boolean;
  needsInstall?: boolean;
  tid?: string;
  pid?: string;
  rawCode?: number;
}

export interface LiveReplyParams {
  tid: string;
  forumId: string;
  forumName: string;
  content: string;
  nickName?: string;
  postId?: string;
  floor?: string;
  replyPostId?: string;
}

export interface LiveThreadParams {
  forumId: string;
  forumName: string;
  title: string;
  content: string;
}

export interface TiebaJsonBridgeHandle {
  fetchPath: (path: string) => Promise<Record<string, unknown>>;
  fetchMoFloors: (
    tid: string,
    offset: number,
    onlyLZ: boolean
  ) => Promise<MoBackfillResult>;
  postReply: (params: LiveReplyParams) => Promise<LiveWriteResult>;
  postThread: (params: LiveThreadParams) => Promise<LiveWriteResult>;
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

  const makeReplyJs = (id: string, p: LiveReplyParams) => {
    const cleanTid = p.tid.replace(/[^\d]/g, '');
    const cleanFid = (p.forumId || '').replace(/[^\d]/g, '');
    const cleanKw = (p.forumName || '').replace(/吧$/, '').trim();
    return `
(function() {
  var ID = ${JSON.stringify(id)};
  var TID = ${JSON.stringify(cleanTid)};
  var FID = ${JSON.stringify(cleanFid)};
  var KW = ${JSON.stringify(cleanKw)};
  var CONTENT = ${JSON.stringify(p.content)};
  var NICK = ${JSON.stringify(p.nickName || '')};
  var PID = ${JSON.stringify(p.postId || '')};
  var FLOOR = ${JSON.stringify(p.floor || '')};
  var LZL_ID = ${JSON.stringify(p.replyPostId || '')};

  function done(res) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'qingba_bridge_res',
      id: ID,
      ok: true,
      kind: 'write',
      write: res
    }));
  }

  function encodeForm(obj) {
    var pairs = [];
    for (var k in obj) {
      if (obj.hasOwnProperty(k) && obj[k] !== undefined && obj[k] !== null && obj[k] !== '') {
        pairs.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(obj[k])));
      }
    }
    return pairs.join('&');
  }

  async function fetchAuthTbs() {
    var r1 = await fetch('/dc/common/tbs', { method: 'GET', credentials: 'include' });
    var t1 = await r1.text();
    if (t1 && t1.trim().charAt(0) !== '<') {
      try {
        var j1 = JSON.parse(t1);
        var login1 = Number(j1.is_login) === 1 || j1.is_login === true;
        if (login1 && j1.tbs) {
          return { ok: true, tbs: String(j1.tbs) };
        }
        if (j1.is_login === 0 || j1.is_login === false) {
          return { ok: false, needsLogin: true, detail: 'tbs_login=0' };
        }
      } catch (e1) {}
    }
    var r2 = await fetch('/mo/q/newmoindex', { method: 'GET', credentials: 'include' });
    var t2 = await r2.text();
    if (t2 && t2.trim().charAt(0) !== '<') {
      try {
        var j2 = JSON.parse(t2);
        var d2 = j2 && j2.data ? j2.data : {};
        var login2 = Number(d2.is_login) === 1 || d2.is_login === true || (j2.no === 0 && d2.is_login !== 0 && d2.is_login !== false);
        if (login2 && d2.tbs) {
          return { ok: true, tbs: String(d2.tbs) };
        }
        return { ok: false, needsLogin: true, detail: 'idx_no=' + j2.no };
      } catch (e2) {}
    }
    return { ok: false, needsLogin: true, detail: 'st=' + r1.status + '/' + r2.status };
  }

  async function run() {
    try {
      if (String(location.hostname || '').indexOf('tieba.baidu.com') === -1) {
        done({ ok: false, message: '当前连接不在贴吧域名下（' + String(location.hostname || 'unknown') + '），请重试' });
        return;
      }
      var auth = await fetchAuthTbs();
      if (!auth.ok || !auth.tbs) {
        done({
          ok: false,
          needsLogin: true,
          message: '百度账号尚未登录或登录已过期，请先重新登录（' + (auth.detail || '未登录') + '）'
        });
        return;
      }
      var now = Date.now();
      var fields = {
        co: CONTENT,
        _t: now,
        tag: '11',
        upload_img_info: '',
        fid: FID,
        src: '1',
        word: KW,
        tbs: auth.tbs,
        z: TID,
        lp: '6026',
        nick_name: NICK
      };
      if (PID) fields.pid = PID;
      if (FLOOR) fields.floor = FLOOR;
      if (LZL_ID) fields.lzl_id = LZL_ID;

      var rr = await fetch('/mo/q/apubpost?_t=' + now, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
          'Accept': 'application/json, text/plain, */*'
        },
        body: encodeForm(fields)
      });
      var rt = await rr.text();
      if (!rt || rt.trim().charAt(0) === '<') {
        done({ ok: false, needsVerify: true, message: '百度要求先完成安全验证（HTTP ' + rr.status + '），请点「去官方页确认」' });
        return;
      }
      var rj = JSON.parse(rt);
      var code = typeof rj.no === 'number' ? rj.no : (typeof rj.err_code === 'number' ? rj.err_code : (typeof rj.error_code === 'number' ? rj.error_code : 0));
      var errText = String(rj.error || rj.errmsg || rj.msg || '').trim();
      var dataObj = rj.data && typeof rj.data === 'object' ? rj.data : {};
      var needVerify = Boolean(dataObj.need_vcode || dataObj.captcha || dataObj.vcode || errText.indexOf('验证') !== -1 || errText.indexOf('风控') !== -1 || code === 220034 || code === 40);
      if (code === 0 && !needVerify) {
        done({ ok: true, message: '回复成功', pid: String(dataObj.pid || dataObj.post_id || ''), rawCode: 0 });
        return;
      }
      if (code === 1 || code === 110001 || errText.indexOf('登录') !== -1) {
        done({ ok: false, needsLogin: true, message: (errText || '登录已过期，请重新登录百度账号') + '（代码 ' + code + '）', rawCode: code });
        return;
      }
      if (needVerify) {
        done({ ok: false, needsVerify: true, message: (errText || '百度要求完成滑块或安全验证后再发送') + '（代码 ' + code + '）', rawCode: code });
        return;
      }
      done({ ok: false, message: (errText || '回复未成功') + '（代码 ' + code + '，HTTP ' + rr.status + '）', rawCode: code });
    } catch (err) {
      done({ ok: false, message: '回帖请求出错：' + String(err && err.message ? err.message : err) });
    }
  }
  run();
})();
true;`;
  };

  const makeThreadJs = (id: string, p: LiveThreadParams) => {
    const cleanFid = (p.forumId || '').replace(/[^\d]/g, '');
    const cleanKw = (p.forumName || '').replace(/吧$/, '').trim();
    return `
(function() {
  var ID = ${JSON.stringify(id)};
  var FID = ${JSON.stringify(cleanFid)};
  var KW = ${JSON.stringify(cleanKw)};
  var TITLE = ${JSON.stringify(p.title)};
  var CONTENT = ${JSON.stringify(p.content)};

  function done(res) {
    window.ReactNativeWebView.postMessage(JSON.stringify({
      type: 'qingba_bridge_res',
      id: ID,
      ok: true,
      kind: 'write',
      write: res
    }));
  }

  function encodeForm(obj) {
    var pairs = [];
    for (var k in obj) {
      if (obj.hasOwnProperty(k) && obj[k] !== undefined && obj[k] !== null) {
        pairs.push(encodeURIComponent(k) + '=' + encodeURIComponent(String(obj[k])));
      }
    }
    return pairs.join('&');
  }

  async function fetchAuthTbs() {
    var r1 = await fetch('/dc/common/tbs', { method: 'GET', credentials: 'include' });
    var t1 = await r1.text();
    if (t1 && t1.trim().charAt(0) !== '<') {
      try {
        var j1 = JSON.parse(t1);
        var login1 = Number(j1.is_login) === 1 || j1.is_login === true;
        if (login1 && j1.tbs) {
          return { ok: true, tbs: String(j1.tbs) };
        }
        if (j1.is_login === 0 || j1.is_login === false) {
          return { ok: false, needsLogin: true, detail: 'tbs_login=0' };
        }
      } catch (e1) {}
    }
    var r2 = await fetch('/mo/q/newmoindex', { method: 'GET', credentials: 'include' });
    var t2 = await r2.text();
    if (t2 && t2.trim().charAt(0) !== '<') {
      try {
        var j2 = JSON.parse(t2);
        var d2 = j2 && j2.data ? j2.data : {};
        var login2 = Number(d2.is_login) === 1 || d2.is_login === true || (j2.no === 0 && d2.is_login !== 0 && d2.is_login !== false);
        if (login2 && d2.tbs) {
          return { ok: true, tbs: String(d2.tbs) };
        }
        return { ok: false, needsLogin: true, detail: 'idx_no=' + j2.no };
      } catch (e2) {}
    }
    return { ok: false, needsLogin: true, detail: 'st=' + r1.status + '/' + r2.status };
  }

  async function run() {
    try {
      if (String(location.hostname || '').indexOf('tieba.baidu.com') === -1) {
        done({ ok: false, message: '当前连接不在贴吧域名下（' + String(location.hostname || 'unknown') + '），请重试' });
        return;
      }
      var auth = await fetchAuthTbs();
      if (!auth.ok || !auth.tbs) {
        done({
          ok: false,
          needsLogin: true,
          message: '百度账号尚未登录或登录已过期，请先重新登录（' + (auth.detail || '未登录') + '）'
        });
        return;
      }
      var fields = {
        ie: 'utf-8',
        kw: KW,
        fid: FID,
        tid: '0',
        vcode_md5: '',
        floor_num: '0',
        rich_text: '1',
        tbs: auth.tbs,
        content: CONTENT,
        title: TITLE,
        files: '[]',
        anonymous: '1',
        new_vcode: '1',
        tag: '11',
        name_show: ''
      };
      var rr = await fetch('/f/commit/thread/add', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
          'Accept': 'application/json, text/plain, */*'
        },
        body: encodeForm(fields)
      });
      var rt = await rr.text();
      if (!rt || rt.trim().charAt(0) === '<') {
        done({ ok: false, needsVerify: true, message: '百度要求先完成安全验证（HTTP ' + rr.status + '），请点「去官方页发帖」完成确认' });
        return;
      }
      var rj = JSON.parse(rt);
      var code = typeof rj.no === 'number' ? rj.no : (typeof rj.err_code === 'number' ? rj.err_code : (typeof rj.error_code === 'number' ? rj.error_code : 0));
      var errText = String(rj.error || rj.errmsg || rj.msg || '').trim();
      var dataObj = rj.data && typeof rj.data === 'object' ? rj.data : {};
      var needVerify = Boolean(dataObj.need_vcode || dataObj.captcha || dataObj.vcode || errText.indexOf('验证') !== -1 || errText.indexOf('风控') !== -1 || code === 220034 || code === 40);
      if (code === 0 && !needVerify) {
        done({ ok: true, message: '发帖成功', tid: String(dataObj.tid || dataObj.thread_id || ''), rawCode: 0 });
        return;
      }
      if (code === 1 || code === 110001 || errText.indexOf('登录') !== -1) {
        done({ ok: false, needsLogin: true, message: (errText || '登录已过期，请重新登录百度账号') + '（代码 ' + code + '）', rawCode: code });
        return;
      }
      if (needVerify) {
        done({ ok: false, needsVerify: true, message: (errText || '百度要求完成滑块或安全验证后再发送') + '（代码 ' + code + '）', rawCode: code });
        return;
      }
      done({ ok: false, message: (errText || '发帖未成功') + '（代码 ' + code + '，HTTP ' + rr.status + '）', rawCode: code });
    } catch (err) {
      done({ ok: false, message: '发帖请求出错：' + String(err && err.message ? err.message : err) });
    }
  }
  run();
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
    postReply: (params: LiveReplyParams) =>
      enqueueJs((id) => makeReplyJs(id, params)) as Promise<LiveWriteResult>,
    postThread: (params: LiveThreadParams) =>
      enqueueJs((id) => makeThreadJs(id, params)) as Promise<LiveWriteResult>,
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
        kind?: 'json' | 'mo' | 'write';
        text?: string;
        floors?: MoFloorRaw[];
        diag?: string;
        write?: LiveWriteResult;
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

      if (msg.kind === 'write') {
        pending.resolve(
          msg.write ?? { ok: false, message: '提交响应为空，请重试' }
        );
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
        source={{ uri: TIEBA_BRIDGE_URL }}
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
