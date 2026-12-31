import { Platform } from 'react-native';

import {
  isCookieReaderAvailable,
  readBaiduCookies,
} from '@/modules/tieba-cookies';
import {
  addPostProto,
  addThreadProto,
  type ProtoWriteResult,
} from '@/services/tiebaProtoClient';

export interface LiveWriteResult extends ProtoWriteResult {
  needsInstall?: boolean;
}

export interface SubmitReplyParams {
  tid: string;
  forumId: string;
  forumName: string;
  content: string;
  nameShow?: string;
  postId?: string;
  subPostId?: string;
  replyUserId?: string;
}

export interface SubmitThreadParams {
  forumId: string;
  forumName: string;
  title: string;
  content: string;
  nameShow?: string;
}

async function fetchTbsWithCookies(
  bduss: string,
  stoken?: string
): Promise<{ ok: boolean; tbs: string; needsLogin?: boolean; message?: string }> {
  const cookieHeader = stoken
    ? `BDUSS=${bduss}; STOKEN=${stoken}`
    : `BDUSS=${bduss}`;
  const headers: Record<string, string> = {
    Cookie: cookieHeader,
    Accept: 'application/json, text/plain, */*',
    'User-Agent':
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  };

  try {
    const r1 = await fetch('https://tieba.baidu.com/dc/common/tbs', {
      method: 'GET',
      headers,
    });
    const t1 = await r1.text();
    if (t1 && t1.trim().charAt(0) !== '<') {
      const j1 = JSON.parse(t1) as {
        tbs?: string;
        is_login?: number | boolean;
      };
      const isLogin = Number(j1.is_login) === 1 || j1.is_login === true;
      if (isLogin && j1.tbs) {
        return { ok: true, tbs: String(j1.tbs) };
      }
      if (j1.is_login === 0 || j1.is_login === false) {
        return {
          ok: false,
          tbs: '',
          needsLogin: true,
          message: '百度账号登录态已失效，请重新登录百度账号',
        };
      }
    }
  } catch {
    // Fallback to newmoindex below.
  }

  try {
    const r2 = await fetch('https://tieba.baidu.com/mo/q/newmoindex', {
      method: 'GET',
      headers,
    });
    const t2 = await r2.text();
    if (t2 && t2.trim().charAt(0) !== '<') {
      const j2 = JSON.parse(t2) as {
        no?: number;
        error?: string;
        data?: { tbs?: string; is_login?: number | boolean };
      };
      const data = j2.data ?? {};
      const isLogin =
        Number(data.is_login) === 1 ||
        data.is_login === true ||
        (j2.no === 0 && data.is_login !== 0 && data.is_login !== false);
      if (isLogin && data.tbs) {
        return { ok: true, tbs: String(data.tbs) };
      }
      return {
        ok: false,
        tbs: '',
        needsLogin: true,
        message: j2.error || '百度账号登录态已失效，请重新登录百度账号',
      };
    }
  } catch (err) {
    return {
      ok: false,
      tbs: '',
      message: `获取验证票据失败：${err instanceof Error ? err.message : '网络异常'}`,
    };
  }

  return {
    ok: false,
    tbs: '',
    needsLogin: true,
    message: '暂时未能确认百度登录状态，请重新登录后再试',
  };
}

async function resolveAuthSession(): Promise<
  | { ok: true; bduss: string; stoken: string; tbs: string }
  | { ok: false; result: LiveWriteResult }
> {
  if (Platform.OS === 'web') {
    return {
      ok: false,
      result: {
        ok: false,
        message: '电脑浏览器预览不支持发帖/回帖，请在 iPhone 安装新版清吧后使用。',
      },
    };
  }

  if (!isCookieReaderAvailable()) {
    return {
      ok: false,
      result: {
        ok: false,
        needsInstall: true,
        message:
          '回帖和发帖需要安装新版「清吧」安装包（.ipa）。当前 Expo Go 预览版里苹果限制了登录凭证读取，没法直接用路线 2 发送。',
      },
    };
  }

  const cookies = await readBaiduCookies();
  if (!cookies || !cookies.bduss) {
    return {
      ok: false,
      result: {
        ok: false,
        needsLogin: true,
        message: '尚未读取到百度登录凭证，请先在「我的」里重新登录百度账号。',
      },
    };
  }

  const tbsRes = await fetchTbsWithCookies(cookies.bduss, cookies.stoken);
  if (!tbsRes.ok || !tbsRes.tbs) {
    return {
      ok: false,
      result: {
        ok: false,
        needsLogin: tbsRes.needsLogin,
        message: tbsRes.message || '未能确认百度登录状态，请重试。',
      },
    };
  }

  return {
    ok: true,
    bduss: cookies.bduss,
    stoken: cookies.stoken,
    tbs: tbsRes.tbs,
  };
}

export async function submitLiveReply(
  params: SubmitReplyParams
): Promise<LiveWriteResult> {
  const auth = await resolveAuthSession();
  if (!auth.ok) return auth.result;

  return addPostProto({
    bduss: auth.bduss,
    stoken: auth.stoken,
    tbs: auth.tbs,
    forumId: params.forumId,
    forumName: params.forumName,
    tid: params.tid,
    content: params.content,
    nameShow: params.nameShow,
    postId: params.postId,
    subPostId: params.subPostId,
    replyUserId: params.replyUserId,
  });
}

export async function submitLiveThread(
  params: SubmitThreadParams
): Promise<LiveWriteResult> {
  const auth = await resolveAuthSession();
  if (!auth.ok) return auth.result;

  return addThreadProto({
    bduss: auth.bduss,
    stoken: auth.stoken,
    tbs: auth.tbs,
    forumId: params.forumId,
    forumName: params.forumName,
    title: params.title,
    content: params.content,
    nameShow: params.nameShow,
  });
}
