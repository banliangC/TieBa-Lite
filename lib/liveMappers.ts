import type {
  LiveFloorRaw,
  LiveForumRaw,
  LiveThreadDetailRaw,
  LiveThreadRaw,
} from '@/components/LiveTiebaWebView';
import type {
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

export function mapRawImages(urls: string[], prefix: string): TiebaMedia[] {
  return urls
    .filter((u) => typeof u === 'string' && u.startsWith('https://'))
    .map((uri, idx) => ({
      id: `${prefix}-img-${idx}`,
      type: 'image' as const,
      uri,
      label: `图片 ${idx + 1}`,
      bgPrimary: '#E5E7EB',
      bgSecondary: '#D1D5DB',
      accent: '#1F2937',
      icon: 'camera' as const,
      aspectRatio: 4 / 3,
    }));
}

export function mapRawForum(raw: LiveForumRaw): TiebaForum {
  const name = raw.name || raw.kw;
  return {
    id: `live-kw-${raw.kw}`,
    name,
    category: '生活',
    slogan: raw.hint || '来自百度贴吧实时页面',
    avatarBg: colorForText(name),
    avatarChar: name.slice(0, 1) || '吧',
    membersCount: '实时',
    postsCount: '实时',
    userLevel: 0,
    userLevelTitle: '实时关注',
    isFollowed: true,
    isSignedInToday: false,
    signStreak: 0,
    moderators: [],
    tags: ['实时'],
  };
}

export function mapRawThread(
  raw: LiveThreadRaw,
  fallbackForumName = ''
): TiebaThread {
  const forumName = raw.forumName || fallbackForumName || '贴吧';
  const authorName = raw.author || '贴吧用户';
  const media = mapRawImages(raw.images || [], raw.tid);
  return {
    id: `live-${raw.tid}`,
    forumId: `live-kw-${forumName}`,
    forumName,
    title: raw.title,
    excerpt: raw.excerpt || '点击查看实时帖子全文与楼层回复',
    content: raw.excerpt || raw.title,
    author: {
      id: `live-u-${authorName}`,
      name: authorName,
      nickname: authorName,
      avatarBg: colorForText(authorName),
      avatarText: authorName.slice(0, 1) || '吧',
      level: 0,
    },
    createdAt: raw.createdAt || '实时',
    lastReplyAt: raw.createdAt || '实时',
    location: '实时贴吧',
    isPinned: raw.isPinned,
    isElite: raw.isElite,
    views: 0,
    likes: 0,
    repliesCount: raw.repliesCount || 0,
    media,
    tags: raw.isElite ? ['精华'] : raw.isPinned ? ['置顶'] : undefined,
    floors: [],
  };
}

export function mapRawThreadDetail(
  tid: string,
  detail: LiveThreadDetailRaw
): {
  title: string;
  forumName: string;
  mainContent: string;
  mainAuthor: string;
  mainTime: string;
  mainMedia: TiebaMedia[];
  floors: ThreadFloor[];
} {
  const first: LiveFloorRaw | undefined = detail.floors[0];
  const mainAuthor = first?.author || '楼主';
  const mainMedia = mapRawImages(
    first?.images?.length ? first.images : detail.images || [],
    `main-${tid}`
  );

  const floors: ThreadFloor[] = detail.floors.slice(1).map((fl, idx) => {
    const authorName = fl.author || `吧友 #${fl.floorNumber || idx + 2}`;
    return {
      id: `live-f-${tid}-${idx}-${fl.floorNumber}`,
      floorNumber: fl.floorNumber || idx + 2,
      author: {
        id: `live-u-${authorName}`,
        name: authorName,
        nickname: authorName,
        avatarBg: colorForText(authorName),
        avatarText: authorName.slice(0, 1) || '吧',
        level: 0,
      },
      content: fl.content,
      media: mapRawImages(fl.images || [], `fl-${tid}-${idx}`),
      createdAt: fl.createdAt || '实时',
      location: '实时',
      likes: 0,
      isLZ: authorName === mainAuthor,
      subReplies: [],
      totalSubReplies: 0,
    };
  });

  return {
    title: detail.title || '贴吧实时帖子',
    forumName: detail.forumName || '贴吧',
    mainContent: first?.content || '点击右上角「原网页」可查看完整内容。',
    mainAuthor,
    mainTime: first?.createdAt || '实时',
    mainMedia,
    floors,
  };
}
