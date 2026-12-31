import type {
  SubReply,
  ThreadFloor,
  TiebaForum,
  TiebaMedia,
  TiebaThread,
} from '@/types/tieba';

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

export function normHttpsUrl(url: unknown): string {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('//')) return `https:${trimmed}`;
  if (trimmed.toLowerCase().startsWith('http://')) {
    return `https://${trimmed.slice(7)}`;
  }
  if (trimmed.toLowerCase().startsWith('https://')) return trimmed;
  return '';
}

function normHttps(url: unknown): string {
  return normHttpsUrl(url);
}

/**
 * 将百度贴吧的 portrait 字段转换为可加载的 HTTPS 头像地址。
 * 已实测 https://himg.bdimg.com/sys/portrait/item/<portrait> 返回 HTTP 200 image/jpeg。
 */
export function buildPortraitUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (
    trimmed.startsWith('//') ||
    trimmed.toLowerCase().startsWith('http://') ||
    trimmed.toLowerCase().startsWith('https://')
  ) {
    return normHttpsUrl(trimmed);
  }
  // 去掉 ?t= 时间戳参数，保证列表接口和详情接口共享同一个头像缓存 key，避免进帖重下闪烁
  const portraitId = trimmed.split('?')[0].trim();
  if (!portraitId) return '';
  return `https://himg.bdimg.com/sys/portrait/item/${portraitId}`;
}

export function formatRelativeTime(unixSeconds?: number): string {
  if (!unixSeconds || !Number.isFinite(unixSeconds)) return '实时';
  const ms = unixSeconds > 1e12 ? unixSeconds : unixSeconds * 1000;
  const diffSec = Math.floor((Date.now() - ms) / 1000);
  if (diffSec < 60) return '刚刚';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}分钟前`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}小时前`;
  if (diffSec < 86400 * 7) return `${Math.floor(diffSec / 86400)}天前`;
  const d = new Date(ms);
  return `${d.getMonth() + 1}-${d.getDate()}`;
}

function formatBigCount(n?: number): string {
  if (!n || !Number.isFinite(n)) return '—';
  if (n >= 100000000) return `${(n / 100000000).toFixed(1).replace(/\.0$/, '')}亿`;
  if (n >= 10000) return `${(n / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  return String(n);
}

interface RawRichPart {
  type?: number;
  text?: string;
  c?: string;
  src?: string;
  origin_src?: string;
  big_cdn_src?: string;
  link?: string;
  width?: number | string;
  height?: number | string;
  bsize?: string;
}

function parseMediaAspectRatio(
  rawWidth: unknown,
  rawHeight: unknown,
  rawBsize?: unknown
): number {
  let w = Number(rawWidth || 0);
  let h = Number(rawHeight || 0);
  if ((!(w > 0) || !(h > 0)) && typeof rawBsize === 'string') {
    const parts = rawBsize.split(',');
    if (parts.length === 2) {
      w = Number(parts[0].trim()) || 0;
      h = Number(parts[1].trim()) || 0;
    }
  }
  if (w > 0 && h > 0 && Number.isFinite(w) && Number.isFinite(h)) {
    return Math.min(3.2, Math.max(0.32, w / h));
  }
  return 4 / 3;
}

function parseRichParts(parts: unknown, prefix: string): {
  text: string;
  media: TiebaMedia[];
} {
  if (typeof parts === 'string') {
    return { text: parts.trim(), media: [] };
  }
  if (!Array.isArray(parts)) {
    return { text: '', media: [] };
  }

  const chunks: string[] = [];
  const media: TiebaMedia[] = [];

  parts.forEach((raw, idx) => {
    if (!raw || typeof raw !== 'object') return;
    const p = raw as RawRichPart;
    if (p.type === 3) {
      const uri = normHttps(p.big_cdn_src || p.origin_src || p.src);
      if (uri) {
        media.push({
          id: `${prefix}-m-${idx}`,
          type: 'image',
          uri,
          label: `图片 ${media.length + 1}`,
          bgPrimary: '#E5E7EB',
          bgSecondary: '#D1D5DB',
          accent: '#1F2937',
          icon: 'camera',
          aspectRatio: parseMediaAspectRatio(p.width, p.height, p.bsize),
        });
      }
      return;
    }
    if (p.type === 2) {
      chunks.push(p.c || p.text || '');
      return;
    }
    if (typeof p.text === 'string') {
      chunks.push(p.text);
    }
  });

  return {
    text: chunks.join('').replace(/\n{3,}/g, '\n\n').trim(),
    media,
  };
}

function parseThreadMedia(rawItem: Record<string, unknown>, tid: string): TiebaMedia[] {
  const list = rawItem.media;
  if (!Array.isArray(list)) return [];
  const out: TiebaMedia[] = [];
  list.forEach((m, idx) => {
    if (!m || typeof m !== 'object' || out.length >= 9) return;
    const obj = m as Record<string, unknown>;
    // 优先使用未裁切的 big_pic / origin_pic（small_pic 会被服务端 crop 成固定比例）
    const uri = normHttps(
      obj.big_pic || obj.origin_pic || obj.src_pic || obj.small_pic || obj.src
    );
    if (!uri) return;
    out.push({
      id: `${tid}-pic-${idx}`,
      type: 'image',
      uri,
      label: `图片 ${out.length + 1}`,
      bgPrimary: '#E5E7EB',
      bgSecondary: '#D1D5DB',
      accent: '#1F2937',
      icon: 'camera',
      aspectRatio: parseMediaAspectRatio(obj.width, obj.height, obj.bsize),
    });
  });
  return out;
}

export interface LiveForumResult {
  forum: TiebaForum;
  threads: TiebaThread[];
  hasMore: boolean;
}

export interface LiveThreadResult {
  tid: string;
  title: string;
  forumName: string;
  forumId: string;
  numericForumId: string;
  forumAvatarUrl: string;
  mainAuthor: string;
  mainAvatarChar: string;
  mainAvatarBg: string;
  mainAvatarUrl: string;
  mainLevel: number;
  mainTime: string;
  mainContent: string;
  mainMedia: TiebaMedia[];
  views: number;
  repliesCount: number;
  floors: ThreadFloor[];
  hasMore: boolean;
  totalPage: number;
  pageSize: number;
  rawCount: number;
  lastPid: string;
  pageDebug: string;
}

export class TiebaApiError extends Error {
  readonly needsVerification: boolean;
  constructor(message: string, needsVerification = false) {
    super(message);
    this.name = 'TiebaApiError';
    this.needsVerification = needsVerification;
  }
}

const MOBILE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1';

async function fetchJson(
  url: string,
  referer?: string
): Promise<Record<string, unknown>> {
  const headers: Record<string, string> = {
    Accept: 'application/json, text/plain, */*',
    'User-Agent': MOBILE_UA,
  };
  if (referer) {
    headers.Referer = referer;
  }
  const res = await fetch(url, {
    method: 'GET',
    headers,
    credentials: 'include',
  });

  if (!res.ok) {
    throw new TiebaApiError(`百度贴吧接口返回 HTTP ${res.status}`, res.status === 403);
  }

  const rawText = await res.text();
  if (rawText.trimStart().startsWith('<')) {
    throw new TiebaApiError(
      '百度贴吧当前返回了网页验证或登录页面，请先完成登录/安全验证后再刷新',
      true
    );
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(rawText) as Record<string, unknown>;
  } catch {
    throw new TiebaApiError('贴吧返回数据格式异常，请稍后重试');
  }

  const errno =
    typeof parsed.errno === 'number'
      ? parsed.errno
      : typeof parsed.error_code === 'number'
      ? parsed.error_code
      : typeof parsed.no === 'number'
      ? parsed.no
      : 0;

  if (errno !== 0) {
    const msg =
      String(parsed.errmsg || parsed.error_msg || parsed.error || '') ||
      `错误码 ${errno}`;
    throw new TiebaApiError(
      msg,
      errno === 1 || errno === 110001 || errno === 100001 || msg.includes('验证') || msg.includes('登录')
    );
  }

  return parsed;
}

/**
 * 获取指定贴吧的实时资料与帖子列表（纯 JSON 数据，无网页壳）。
 */
export async function fetchLiveForum(
  kw: string,
  page = 1
): Promise<LiveForumResult> {
  const cleanKw = kw.replace(/吧$/, '').trim();
  const url = `https://tieba.baidu.com/mg/f/getFrsData?kw=${encodeURIComponent(
    cleanKw
  )}&rn=30&pn=${Math.max(1, page)}&sort_type=0`;

  const json = await fetchJson(url);
  const data = (json.data ?? {}) as Record<string, unknown>;
  const rawForum = (data.forum ?? {}) as Record<string, unknown>;
  const rawThreads = Array.isArray(data.thread_list) ? data.thread_list : [];
  const rawPage = (data.page ?? {}) as Record<string, unknown>;

  const forumName = String(rawForum.name || cleanKw);
  const forum: TiebaForum = {
    id: `live-kw-${forumName}`,
    numericId: rawForum.id ? String(rawForum.id) : undefined,
    name: forumName,
    category: '生活',
    slogan: String(rawForum.slogan || '百度贴吧实时讨论区'),
    avatarBg: colorForText(forumName),
    avatarChar: forumName.slice(0, 1) || '吧',
    avatarUrl: normHttps(rawForum.avatar) || undefined,
    membersCount: formatBigCount(Number(rawForum.member_num)),
    postsCount: formatBigCount(Number(rawForum.post_num)),
    userLevel: Number(rawForum.level_id || 0),
    userLevelTitle: String(rawForum.level_name || '吧友'),
    isFollowed: Boolean(rawForum.is_like),
    isSignedInToday: Boolean(rawForum.is_sign),
    signStreak: Number(rawForum.cont_sign_num || 0),
    moderators: [],
    tags: [],
  };

  const threads: TiebaThread[] = [];
  rawThreads.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const t = item as Record<string, unknown>;
    const tid = String(t.tid || t.id || '');
    if (!tid || tid === '0') return;

    const title = String(t.title || '').trim();
    const abs = parseRichParts(t.abstract, tid);
    if (!title && !abs.text) return;

    const authorObj = (t.author ?? {}) as Record<string, unknown>;
    const authorName = String(
      authorObj.show_nickname ||
        authorObj.name_show ||
        authorObj.name ||
        authorObj.user_name ||
        '贴吧用户'
    );
    const createdUnix = Number(t.create_time || 0);
    const lastUnix = Number(t.last_time_int || t.create_time || 0);
    const media = parseThreadMedia(t, tid);
    const finalMedia = media.length > 0 ? media : abs.media;

    threads.push({
      id: `live-${tid}`,
      forumId: forum.id,
      forumName,
      title: title || abs.text.slice(0, 60),
      excerpt: abs.text || '点击查看帖子详情与楼层回复',
      content: abs.text || title,
      author: {
        id: String(authorObj.user_id || authorObj.id || authorName),
        name: authorName,
        nickname: authorName,
        avatarBg: colorForText(authorName),
        avatarText: authorName.slice(0, 1) || '吧',
        avatarUrl: buildPortraitUrl(authorObj.portrait) || undefined,
        level: Number(authorObj.level_id || 0),
      },
      createdAt: formatRelativeTime(createdUnix || lastUnix),
      lastReplyAt: formatRelativeTime(lastUnix || createdUnix),
      location: String(authorObj.ip_address || '贴吧'),
      isPinned: Boolean(t.is_top),
      isElite: Boolean(t.is_good),
      isHot: Number(t.reply_num || 0) >= 50,
      views: Number(t.view_num || 0),
      likes: Number(t.agree_num || (t.agree as Record<string, unknown> | undefined)?.agree_num || 0),
      repliesCount: Number(t.reply_num || 0),
      media: finalMedia,
      floors: [],
    });
  });

  const hasMore = Boolean(rawPage.has_more ?? rawThreads.length >= 20);
  return { forum, threads, hasMore };
}

export function buildGetPbDataPath(
  tid: string,
  page = 1,
  onlyLZ = false
): string {
  const cleanTid = tid.replace(/[^\d]/g, '');
  return `/mg/p/getPbData?kz=${cleanTid}&obj_param2=safari&format=json&sort=0&rn=30&pn=${Math.max(
    1,
    page
  )}&lz=${onlyLZ ? 1 : 0}`;
}

export function parsePbDataJson(
  json: Record<string, unknown>,
  tid: string,
  page = 1
): LiveThreadResult {
  const cleanTid = tid.replace(/[^\d]/g, '');
  const errno =
    typeof json.errno === 'number'
      ? json.errno
      : typeof json.error_code === 'number'
      ? json.error_code
      : typeof json.no === 'number'
      ? json.no
      : 0;
  if (errno !== 0) {
    const msg =
      String(json.errmsg || json.error_msg || json.error || '') ||
      `错误码 ${errno}`;
    throw new TiebaApiError(
      msg,
      errno === 1 ||
        errno === 110001 ||
        errno === 100001 ||
        msg.includes('验证') ||
        msg.includes('登录')
    );
  }

  const data = (json.data ?? {}) as Record<string, unknown>;
  const rawForum = (data.forum ?? {}) as Record<string, unknown>;
  const rawThread = (data.thread ?? {}) as Record<string, unknown>;
  const rawPosts = Array.isArray(data.post_list) ? data.post_list : [];
  const rawPage = (data.page ?? {}) as Record<string, unknown>;

  const forumName = String(rawForum.name || '贴吧');
  const title = String(rawThread.title || '贴吧实时帖子').trim();
  const threadAuthorObj = (rawThread.author ?? {}) as Record<string, unknown>;
  const threadAuthorId = String(
    threadAuthorObj.id || threadAuthorObj.user_id || ''
  );

  const firstPost = (rawPosts[0] ?? {}) as Record<string, unknown>;
  const firstPostFloor = Number(firstPost.floor ?? firstPost.no ?? 1);
  const firstAuthorObj = (firstPost.author ?? threadAuthorObj) as Record<
    string,
    unknown
  >;
  const mainAuthor = String(
    firstAuthorObj.show_nickname ||
      firstAuthorObj.name_show ||
      firstAuthorObj.name ||
      firstAuthorObj.user_name ||
      '楼主'
  );
  const firstParsed = parseRichParts(firstPost.content, `main-${cleanTid}`);

  const floors: ThreadFloor[] = [];
  const startIdx = page === 1 && firstPostFloor === 1 ? 1 : 0;

  rawPosts.slice(startIdx).forEach((item, idx) => {
    if (!item || typeof item !== 'object') return;
    const p = item as Record<string, unknown>;
    const pid = String(p.id || `${cleanTid}-${page}-${idx}`);
    const aObj = (p.author ?? {}) as Record<string, unknown>;
    const authorName = String(
      aObj.show_nickname ||
        aObj.name_show ||
        aObj.name ||
        aObj.user_name ||
        '吧友'
    );
    const parsed = parseRichParts(p.content, pid);
    const subListRaw = Array.isArray(p.sub_post_list) ? p.sub_post_list : [];
    const subReplies: SubReply[] = subListRaw.map((sr, sIdx) => {
      const sObj = (sr ?? {}) as Record<string, unknown>;
      const sAuthor = (sObj.author ?? {}) as Record<string, unknown>;
      const sName = String(
        sAuthor.show_nickname || sAuthor.name_show || sAuthor.name || '吧友'
      );
      const sParsed = parseRichParts(sObj.content, `${pid}-sr-${sIdx}`);
      return {
        id: String(sObj.id || `${pid}-sr-${sIdx}`),
        author: {
          id: String(sAuthor.id || sAuthor.user_id || sName),
          name: sName,
          nickname: sName,
          avatarBg: colorForText(sName),
          avatarText: sName.slice(0, 1) || '吧',
          avatarUrl: buildPortraitUrl(sAuthor.portrait) || undefined,
          level: Number(sAuthor.level_id || 0),
        },
        content: sParsed.text || '[图片/表情]',
        createdAt: formatRelativeTime(Number(sObj.time || 0)),
        likes: Number(
          (sObj.agree as Record<string, unknown> | undefined)?.agree_num || 0
        ),
        isLZ:
          Boolean(threadAuthorId) &&
          String(sAuthor.id || sAuthor.user_id || '') === threadAuthorId,
      };
    });

    floors.push({
      id: pid,
      floorNumber: Number(p.floor ?? p.no ?? idx + 2),
      author: {
        id: String(aObj.id || aObj.user_id || authorName),
        name: authorName,
        nickname: authorName,
        avatarBg: colorForText(authorName),
        avatarText: authorName.slice(0, 1) || '吧',
        avatarUrl: buildPortraitUrl(aObj.portrait) || undefined,
        level: Number(aObj.level_id || 0),
      },
      content: parsed.text || (parsed.media.length > 0 ? '[图片]' : ''),
      media: parsed.media,
      createdAt: formatRelativeTime(Number(p.time || 0)),
      location: String(aObj.ip_address || '贴吧'),
      likes: Number(
        (p.agree as Record<string, unknown> | undefined)?.agree_num || 0
      ),
      isLZ:
        Boolean(threadAuthorId) &&
        String(aObj.id || aObj.user_id || '') === threadAuthorId,
      subReplies,
      totalSubReplies: Number(p.sub_post_number || subReplies.length),
    });
  });

  const currentPage = Number(rawPage.current_page || page);
  const totalPage = Number(rawPage.total_page || currentPage);
  const pageSize = Number(rawPage.page_size || 0);
  const rawHasMore = rawPage.has_more;
  const hasMore = Boolean(
    rawHasMore !== undefined
      ? Number(rawHasMore) !== 0 && Boolean(rawHasMore)
      : currentPage < totalPage
  );
  const lastRawPost = (rawPosts[rawPosts.length - 1] ?? {}) as Record<
    string,
    unknown
  >;
  const lastPid = String(lastRawPost.id || '');
  const totalCount = Number(rawPage.total_count ?? 0);
  const firstF = floors[0]?.floorNumber ?? 0;
  const lastF = floors[floors.length - 1]?.floorNumber ?? 0;
  const pageDebug = `pn=${page} raw=${rawPosts.length} floors=${firstF}~${lastF} page_size=${pageSize} cur=${currentPage}/${totalPage} total=${totalCount} has_more=${String(rawHasMore)}`;

  return {
    tid: cleanTid,
    title,
    forumName,
    forumId: `live-kw-${forumName}`,
    numericForumId: rawForum.id ? String(rawForum.id) : '',
    forumAvatarUrl: normHttps(rawForum.avatar),
    mainAuthor,
    mainAvatarChar: mainAuthor.slice(0, 1) || '楼',
    mainAvatarBg: colorForText(mainAuthor),
    mainAvatarUrl: buildPortraitUrl(firstAuthorObj.portrait),
    mainLevel: Number(firstAuthorObj.level_id || 0),
    mainTime: formatRelativeTime(
      Number(firstPost.time || rawThread.create_time || 0)
    ),
    mainContent: firstParsed.text || title,
    mainMedia: firstParsed.media,
    views: Number(rawThread.view_num || 0),
    repliesCount: Number(rawThread.reply_num || 0),
    floors,
    hasMore,
    totalPage,
    pageSize,
    rawCount: rawPosts.length,
    lastPid,
    pageDebug,
  };
}

/**
 * 获取指定帖子的实时楼层与楼中楼数据（纯 JSON 数据）。
 */
export async function fetchLiveThread(
  tid: string,
  page = 1,
  onlyLZ = false
): Promise<LiveThreadResult> {
  const cleanTid = tid.replace(/[^\d]/g, '');
  const path = buildGetPbDataPath(cleanTid, page, onlyLZ);
  const json = await fetchJson(
    `https://tieba.baidu.com${path}`,
    `https://tieba.baidu.com/p/${cleanTid}`
  );
  return parsePbDataJson(json, cleanTid, page);
}

/**
 * 轻量拉取单个贴吧的官方头像 URL（用于进吧列表补全图标，响应仅 ~3.7KB）。
 */
export async function fetchForumAvatar(kw: string): Promise<string> {
  const cleanKw = kw.replace(/吧$/, '').trim();
  if (!cleanKw) return '';
  const url = `https://tieba.baidu.com/mg/f/getFrsData?kw=${encodeURIComponent(
    cleanKw
  )}&rn=1&pn=1&sort_type=0`;
  const json = await fetchJson(url);
  const data = (json.data ?? {}) as Record<string, unknown>;
  const rawForum = (data.forum ?? {}) as Record<string, unknown>;
  return normHttpsUrl(rawForum.avatar);
}

/**
 * 并行拉取用户关注的贴吧列表的最新实时帖子，组成「发现」原生瀑布流。
 */
export async function fetchLiveFeed(keywords: string[]): Promise<{
  forums: TiebaForum[];
  threads: TiebaThread[];
  errors: string[];
}> {
  const list = keywords.slice(0, 6);
  const results = await Promise.allSettled(
    list.map((kw) => fetchLiveForum(kw, 1))
  );

  const forums: TiebaForum[] = [];
  const allThreads: TiebaThread[] = [];
  const errors: string[] = [];

  results.forEach((res, idx) => {
    if (res.status === 'fulfilled') {
      forums.push(res.value.forum);
      allThreads.push(...res.value.threads.slice(0, 8));
    } else {
      errors.push(
        `${list[idx]}吧：${res.reason instanceof Error ? res.reason.message : '拉取失败'}`
      );
    }
  });

  return { forums, threads: allThreads, errors };
}
