import { normHttpsUrl } from '@/services/tiebaApi';
import type { TiebaForum } from '@/types/tieba';

export interface AccountSyncRawForum {
  forum_id?: string | number;
  forum_name?: string;
  user_level?: number | string;
  level_id?: number | string;
  level?: number | string;
  is_sign?: number | boolean | string;
  cont_sign_num?: number | string;
  avatar?: string;
}

export interface AccountSyncPayload {
  type: 'qingba_account_sync';
  ok: boolean;
  needsLogin: boolean;
  userName: string;
  userPortrait?: string;
  forums: AccountSyncRawForum[];
  error: string;
}

/**
 * 在用户本人已登录的 WKWebView 同源上下文（tieba.baidu.com）内调用只读接口，
 * 获取当前百度账号真实关注的贴吧、等级与今日签到状态。
 * 不读取密码，不绕过任何验证；若未登录或返回验证页则如实回报 needsLogin: true。
 */
export const ACCOUNT_SYNC_SCRIPT = `
(function() {
  function send(payload) {
    try {
      if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    } catch (e) {}
  }

  async function run() {
    try {
      var res = await fetch('/mo/q/newmoindex', {
        method: 'GET',
        credentials: 'include',
        headers: { 'Accept': 'application/json, text/plain, */*' }
      });
      var text = await res.text();
      if (!text || text.trim().charAt(0) === '<') {
        send({
          type: 'qingba_account_sync',
          ok: false,
          needsLogin: true,
          userName: '',
          forums: [],
          error: '请先在百度官方页面完成登录或安全验证'
        });
        return;
      }

      var json = JSON.parse(text);
      var data = json && json.data ? json.data : {};
      var isLogin = data.is_login !== 0 && json.no === 0;
      var likeList = Array.isArray(data.like_forum) ? data.like_forum : [];

      var userName = String(
        (data.user && (data.user.name_show || data.user.name)) ||
        data.name_show ||
        data.name ||
        ''
      ).trim();

      var userPortrait = String(
        (data.user && (data.user.portrait || data.user.user_portrait)) ||
        data.portrait ||
        data.user_portrait ||
        ''
      ).trim();

      if (!userName || !userPortrait) {
        try {
          var ur = await fetch('/f/user/json_userinfo', {
            method: 'GET',
            credentials: 'include'
          });
          var ut = await ur.text();
          if (ut && ut.trim().charAt(0) !== '<') {
            var uj = JSON.parse(ut);
            var ud = uj && uj.data ? uj.data : {};
            if (!userName) {
              userName = String(ud.user_name_show || ud.user_name_weak || ud.user_name || '').trim();
            }
            if (!userPortrait) {
              userPortrait = String(ud.user_portrait || ud.portrait || '').trim();
            }
          }
        } catch (e2) {}
      }

      if (!isLogin && likeList.length === 0) {
        send({
          type: 'qingba_account_sync',
          ok: false,
          needsLogin: true,
          userName: '',
          forums: [],
          error: String(json.error || '百度账号尚未登录或登录态已过期')
        });
        return;
      }

      var forums = likeList.map(function(item) {
        return {
          forum_id: item.forum_id || item.fid || '',
          forum_name: item.forum_name || item.fname || item.name || '',
          user_level: item.user_level != null ? item.user_level : (item.level_id != null ? item.level_id : (item.level || 0)),
          is_sign: item.is_sign != null ? item.is_sign : 0,
          cont_sign_num: item.cont_sign_num || 0,
          avatar: item.avatar || item.forum_avatar || ''
        };
      }).filter(function(f) { return Boolean(f.forum_name); });

      send({
        type: 'qingba_account_sync',
        ok: true,
        needsLogin: false,
        userName: userName,
        userPortrait: userPortrait,
        forums: forums,
        error: ''
      });
    } catch (err) {
      send({
        type: 'qingba_account_sync',
        ok: false,
        needsLogin: false,
        userName: '',
        forums: [],
        error: '同步关注贴吧失败：' + String(err && err.message ? err.message : err)
      });
    }
  }

  run();
})();
true;
`;

const AVATAR_COLORS = [
  '#2563EB',
  '#0D9488',
  '#7C3AED',
  '#D97706',
  '#DC2626',
  '#0284C7',
  '#4F46E5',
  '#059669',
];

function colorForText(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) % 997;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function mapAccountForums(rawList: AccountSyncRawForum[]): TiebaForum[] {
  return rawList
    .map((item) => {
      const name = String(item.forum_name || '').trim();
      if (!name) return null;
      const level = Number(item.user_level ?? item.level_id ?? item.level ?? 0);
      const isSigned =
        Number(item.is_sign) === 1 || item.is_sign === true;
      const forum: TiebaForum = {
        id: `live-kw-${name}`,
        name,
        category: '生活',
        slogan: '百度账号已关注贴吧',
        avatarBg: colorForText(name),
        avatarChar: name.slice(0, 1) || '吧',
        avatarUrl: normHttpsUrl(item.avatar) || undefined,
        membersCount: '已关注',
        postsCount: '',
        userLevel: Number.isFinite(level) ? level : 0,
        userLevelTitle: `Lv.${Number.isFinite(level) ? level : 0}`,
        isFollowed: true,
        isSignedInToday: isSigned,
        signStreak: Number(item.cont_sign_num || 0),
        moderators: [],
        tags: [],
      };
      return forum;
    })
    .filter((f): f is TiebaForum => Boolean(f))
    .sort((a, b) => b.userLevel - a.userLevel);
}
