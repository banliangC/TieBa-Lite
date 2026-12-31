export type ThemePreference = 'system' | 'light' | 'dark';

export type FontScale = 'small' | 'normal' | 'large';

export type AccentKey = 'blue' | 'teal' | 'green' | 'coral' | 'slate';

export type DataSourceMode = 'live' | 'demo';

export interface TiebaUser {
  id: string;
  name: string;
  nickname: string;
  avatarBg: string;
  avatarText: string;
  avatarUrl?: string;
  level: number;
  levelTitle?: string;
  isOfficial?: boolean;
  bio?: string;
}

export interface TiebaMedia {
  id: string;
  type: 'image' | 'photo-card';
  /** 真实接口接入时填写图片 URL */
  uri?: string;
  /** 演示模式下的无网络矢量卡片配色与标题 */
  label: string;
  subtitle?: string;
  bgPrimary: string;
  bgSecondary: string;
  accent: string;
  icon: 'sunny' | 'camera' | 'laptop' | 'game-controller' | 'cafe' | 'paw' | 'musical-notes' | 'map' | 'hardware-chip' | 'book';
  aspectRatio: number;
}

export interface TiebaForum {
  id: string;
  numericId?: string;
  name: string;
  category: '数码' | '游戏' | '生活' | '影音' | '学习';
  slogan: string;
  avatarBg: string;
  avatarChar: string;
  avatarUrl?: string;
  membersCount: string;
  postsCount: string;
  userLevel: number;
  userLevelTitle: string;
  isFollowed: boolean;
  isSignedInToday: boolean;
  signStreak: number;
  moderators: string[];
  tags: string[];
}

export interface SubReply {
  id: string;
  author: TiebaUser;
  replyToName?: string;
  content: string;
  createdAt: string;
  likes: number;
  isLiked?: boolean;
  isLZ?: boolean;
}

export interface ThreadFloor {
  id: string;
  floorNumber: number;
  author: TiebaUser;
  content: string;
  media?: TiebaMedia[];
  createdAt: string;
  location: string;
  likes: number;
  isLiked?: boolean;
  isLZ?: boolean;
  subReplies: SubReply[];
  totalSubReplies: number;
}

export interface TiebaThread {
  id: string;
  forumId: string;
  forumName: string;
  title: string;
  excerpt: string;
  content: string;
  author: TiebaUser;
  createdAt: string;
  lastReplyAt: string;
  location: string;
  isPinned?: boolean;
  isElite?: boolean;
  isHot?: boolean;
  views: number;
  likes: number;
  repliesCount: number;
  media: TiebaMedia[];
  tags?: string[];
  floors: ThreadFloor[];
}

export interface TiebaNotification {
  id: string;
  type: 'reply' | 'mention' | 'like' | 'system';
  userName: string;
  avatarBg: string;
  avatarChar: string;
  title: string;
  content: string;
  threadId?: string;
  forumName?: string;
  createdAt: string;
  isRead: boolean;
}

export interface AppSettings {
  themePreference: ThemePreference;
  fontScale: FontScale;
  accentKey: AccentKey;
  dataSource: DataSourceMode;
  hapticsEnabled: boolean;
  showDemoBanner: boolean;
  compactCards: boolean;
}

export interface AuthSession {
  isLoggedIn: boolean;
  displayName: string;
  handle: string;
  bio: string;
  mode: 'demo' | 'webview';
  avatarBg: string;
  avatarChar: string;
  avatarUrl?: string;
  lastSignedInAt?: string;
  sourceHost?: string;
}
