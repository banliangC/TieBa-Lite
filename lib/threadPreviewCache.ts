import type { LiveThreadResult } from '@/services/tiebaApi';
import type { TiebaThread } from '@/types/tieba';

export type ThreadPreviewMeta = Omit<LiveThreadResult, 'floors'>;

const MAX_CACHE_SIZE = 30;
const previewCache = new Map<string, ThreadPreviewMeta>();

function normalizeTid(raw: string): string {
  return raw.replace(/^live-/, '').replace(/[^\d]/g, '');
}

/**
 * 在列表页点击帖子前保存首楼快照，进帖首帧即可直接渲染标题、楼主、正文与已缓存图片，
 * 随后再无缝加载完整首楼与全部回复楼层，消除进帖瞬间的空白等待。
 */
export function saveThreadPreview(
  thread: TiebaThread,
  forumAvatarUrl?: string,
  numericForumId?: string
): void {
  const tid = normalizeTid(thread.id);
  if (!tid) return;

  const meta: ThreadPreviewMeta = {
    tid,
    title: thread.title || '贴吧实时帖子',
    forumName: thread.forumName || '贴吧',
    forumId: thread.forumId || `live-kw-${thread.forumName || '贴吧'}`,
    numericForumId: numericForumId || '',
    forumAvatarUrl: forumAvatarUrl || '',
    mainAuthor: thread.author.nickname || thread.author.name || '楼主',
    mainAvatarChar: thread.author.avatarText || '楼',
    mainAvatarBg: thread.author.avatarBg || '#2563EB',
    mainAvatarUrl: thread.author.avatarUrl || '',
    mainLevel: thread.author.level || 0,
    mainTime: thread.createdAt || '实时',
    mainContent:
      thread.content && thread.content !== '点击查看帖子详情与楼层回复'
        ? thread.content
        : thread.excerpt && thread.excerpt !== '点击查看帖子详情与楼层回复'
        ? thread.excerpt
        : thread.title,
    mainMedia: thread.media ?? [],
    views: thread.views || 0,
    repliesCount: thread.repliesCount || 0,
    hasMore: false,
    totalPage: 1,
    pageSize: 30,
    rawCount: 0,
    lastPid: '',
    pageDebug: '',
  };

  if (previewCache.has(tid)) {
    previewCache.delete(tid);
  }
  previewCache.set(tid, meta);

  if (previewCache.size > MAX_CACHE_SIZE) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey) previewCache.delete(oldestKey);
  }
}

export function getThreadPreview(tid: string): ThreadPreviewMeta | null {
  const key = normalizeTid(tid);
  if (!key) return null;
  return previewCache.get(key) ?? null;
}

export function updateThreadPreviewMeta(meta: ThreadPreviewMeta): void {
  const key = normalizeTid(meta.tid);
  if (!key) return;
  if (previewCache.has(key)) {
    previewCache.delete(key);
  }
  previewCache.set(key, meta);
  if (previewCache.size > MAX_CACHE_SIZE) {
    const oldestKey = previewCache.keys().next().value;
    if (oldestKey) previewCache.delete(oldestKey);
  }
}
