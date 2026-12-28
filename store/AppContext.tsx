import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import * as SecureStore from 'expo-secure-store';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { Platform, useColorScheme as useRNColorScheme } from 'react-native';

import { AccountSyncBridge } from '@/components/AccountSyncBridge';
import {
  DEMO_USER,
  INITIAL_FORUMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_THREADS,
} from '@/data/mockTieba';
import {
  mapAccountForums,
  type AccountSyncPayload,
} from '@/lib/accountSyncScript';
import {
  buildPortraitUrl,
  fetchForumAvatar,
  fetchLiveFeed,
} from '@/services/tiebaApi';
import {
  type AppPalette,
  FONT_SCALE_MULTIPLIER,
  resolvePalette,
} from '@/theme/palette';
import type {
  AppSettings,
  AuthSession,
  SubReply,
  ThreadFloor,
  TiebaForum,
  TiebaMedia,
  TiebaNotification,
  TiebaThread,
} from '@/types/tieba';

const STORAGE_KEY = '@qingba_state_v1';
const SECURE_SESSION_KEY = 'qingba_auth_session_v1';

const GUEST_USER: AuthSession = {
  isLoggedIn: false,
  displayName: '未登录百度账号',
  handle: '未登录',
  bio: '登录后同步关注吧、消息与实时贴吧会话',
  mode: 'webview',
  avatarBg: '#8E8E93',
  avatarChar: '吧',
};

const DEFAULT_SETTINGS: AppSettings = {
  themePreference: 'system',
  fontScale: 'normal',
  accentKey: 'blue',
  dataSource: 'live',
  hapticsEnabled: true,
  showDemoBanner: true,
  compactCards: false,
};

interface PersistedState {
  forums: TiebaForum[];
  threads: TiebaThread[];
  notifications: TiebaNotification[];
  likedThreadIds: string[];
  bookmarkedThreadIds: string[];
  historyThreadIds: string[];
  myThreadIds: string[];
  accountForums: TiebaForum[];
  savedLiveKeywords: string[];
  settings: AppSettings;
}

interface AppContextValue {
  hydrated: boolean;
  palette: AppPalette;
  fontMultiplier: number;
  forums: TiebaForum[];
  threads: TiebaThread[];
  notifications: TiebaNotification[];
  likedThreadIds: string[];
  bookmarkedThreadIds: string[];
  historyThreadIds: string[];
  myThreadIds: string[];
  settings: AppSettings;
  session: AuthSession;
  unreadCount: number;
  liveForums: TiebaForum[];
  liveThreads: TiebaThread[];
  liveStatus: 'idle' | 'loading' | 'ready' | 'needs-action';
  liveNotice: string | null;
  liveLastUpdated: string | null;
  accountForums: TiebaForum[];
  accountSyncing: boolean;
  accountSyncError: string | null;
  applyAccountSync: (payload: AccountSyncPayload) => Promise<void>;
  syncAccountForums: () => void;
  updateForumAvatar: (forumName: string, avatarUrl: string) => void;
  savedLiveKeywords: string[];
  toggleSavedLiveKeyword: (kw: string) => void;
  refreshLiveHome: () => void;
  triggerHaptic: (style?: 'light' | 'medium' | 'success') => void;
  toggleSignIn: (forumId: string) => void;
  signInAllFollowed: () => number;
  toggleFollowForum: (forumId: string) => void;
  toggleLikeThread: (threadId: string) => void;
  toggleBookmarkThread: (threadId: string) => void;
  toggleLikeFloor: (threadId: string, floorId: string) => void;
  toggleLikeSubReply: (
    threadId: string,
    floorId: string,
    subReplyId: string
  ) => void;
  addThread: (input: {
    forumId: string;
    title: string;
    content: string;
    tags?: string[];
    media?: TiebaMedia[];
  }) => TiebaThread | null;
  saveWebViewSession: (input: {
    sourceHost: string;
    displayName?: string;
  }) => Promise<void>;
  signOutSession: () => Promise<void>;
  addFloorReply: (threadId: string, content: string) => void;
  addSubReply: (
    threadId: string,
    floorId: string,
    content: string,
    replyToName?: string
  ) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  recordHistory: (threadId: string) => void;
  clearHistory: () => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  resetDemoData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const systemScheme = useRNColorScheme();
  const [hydrated, setHydrated] = useState(false);
  const [forums, setForums] = useState<TiebaForum[]>(INITIAL_FORUMS);
  const [threads, setThreads] = useState<TiebaThread[]>(INITIAL_THREADS);
  const [notifications, setNotifications] = useState<TiebaNotification[]>(
    INITIAL_NOTIFICATIONS
  );
  const [likedThreadIds, setLikedThreadIds] = useState<string[]>(['t-102']);
  const [bookmarkedThreadIds, setBookmarkedThreadIds] = useState<string[]>([
    't-101',
    't-105',
  ]);
  const [historyThreadIds, setHistoryThreadIds] = useState<string[]>([
    't-102',
    't-103',
  ]);
  const [myThreadIds, setMyThreadIds] = useState<string[]>([]);
  const [accountForums, setAccountForums] = useState<TiebaForum[]>([]);
  const [accountSyncing, setAccountSyncing] = useState(false);
  const [accountSyncError, setAccountSyncError] = useState<string | null>(null);
  const [syncBridgeId, setSyncBridgeId] = useState(0);
  const [savedLiveKeywords, setSavedLiveKeywords] = useState<string[]>([]);
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [session, setSession] = useState<AuthSession>(GUEST_USER);
  const [liveForums, setLiveForums] = useState<TiebaForum[]>([]);
  const [liveThreads, setLiveThreads] = useState<TiebaThread[]>([]);
  const [liveStatus, setLiveStatus] = useState<
    'idle' | 'loading' | 'ready' | 'needs-action'
  >('idle');
  const [liveNotice, setLiveNotice] = useState<string | null>(null);
  const [liveLastUpdated, setLiveLastUpdated] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!active || !raw) return;
        const parsed = JSON.parse(raw) as Partial<PersistedState>;
        if (Array.isArray(parsed.forums) && parsed.forums.length > 0) {
          setForums(parsed.forums);
        }
        if (Array.isArray(parsed.threads) && parsed.threads.length > 0) {
          setThreads(parsed.threads);
        }
        if (Array.isArray(parsed.notifications)) {
          setNotifications(parsed.notifications);
        }
        if (Array.isArray(parsed.likedThreadIds)) {
          setLikedThreadIds(parsed.likedThreadIds);
        }
        if (Array.isArray(parsed.bookmarkedThreadIds)) {
          setBookmarkedThreadIds(parsed.bookmarkedThreadIds);
        }
        if (Array.isArray(parsed.historyThreadIds)) {
          setHistoryThreadIds(parsed.historyThreadIds);
        }
        if (Array.isArray(parsed.myThreadIds)) {
          setMyThreadIds(parsed.myThreadIds);
        }
        if (Array.isArray(parsed.accountForums)) {
          setAccountForums(parsed.accountForums);
        }
        if (Array.isArray(parsed.savedLiveKeywords)) {
          setSavedLiveKeywords(parsed.savedLiveKeywords);
        }
        if (parsed.settings) {
          setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
        }

        try {
          const rawSession =
            Platform.OS === 'web'
              ? await AsyncStorage.getItem(SECURE_SESSION_KEY)
              : await SecureStore.getItemAsync(SECURE_SESSION_KEY);
          if (active && rawSession) {
            const savedSession = JSON.parse(rawSession) as AuthSession;
            if (savedSession && savedSession.displayName) {
              setSession(savedSession);
            }
          }
        } catch {
          // Keep default demo session if Keychain item cannot be read.
        }
      } catch {
        // Ignore corrupt local cache and fall back to fresh demo data.
      } finally {
        if (active) setHydrated(true);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const payload: PersistedState = {
      forums,
      threads,
      notifications,
      likedThreadIds,
      bookmarkedThreadIds,
      historyThreadIds,
      myThreadIds,
      accountForums,
      savedLiveKeywords,
      settings,
    };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload)).catch(() => {
      // Ignore storage quota errors in demo mode.
    });
  }, [
    hydrated,
    forums,
    threads,
    notifications,
    likedThreadIds,
    bookmarkedThreadIds,
    historyThreadIds,
    myThreadIds,
    accountForums,
    savedLiveKeywords,
    settings,
  ]);

  const palette = useMemo<AppPalette>(() => {
    const isDark =
      settings.themePreference === 'dark'
        ? true
        : settings.themePreference === 'light'
        ? false
        : systemScheme === 'dark';
    return resolvePalette(isDark, settings.accentKey);
  }, [settings.themePreference, settings.accentKey, systemScheme]);

  const fontMultiplier = FONT_SCALE_MULTIPLIER[settings.fontScale];

  const triggerHaptic = useCallback(
    (style: 'light' | 'medium' | 'success' = 'light') => {
      if (!settings.hapticsEnabled || Platform.OS === 'web') return;
      try {
        if (style === 'success') {
          Haptics.notificationAsync(
            Haptics.NotificationFeedbackType.Success
          ).catch(() => {});
        } else if (style === 'medium') {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => {}
          );
        } else {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
            () => {}
          );
        }
      } catch {
        // Unsupported device.
      }
    },
    [settings.hapticsEnabled]
  );

  const unreadCount = useMemo(
    () =>
      settings.dataSource === 'live'
        ? 0
        : notifications.filter((n) => !n.isRead).length,
    [notifications, settings.dataSource]
  );

  const toggleSignIn = useCallback(
    (forumId: string) => {
      triggerHaptic('success');
      setForums((prev) =>
        prev.map((f) => {
          if (f.id !== forumId || f.isSignedInToday) return f;
          return {
            ...f,
            isSignedInToday: true,
            signStreak: f.signStreak + 1,
          };
        })
      );
    },
    [triggerHaptic]
  );

  const signInAllFollowed = useCallback(() => {
    let newlySigned = 0;
    setForums((prev) =>
      prev.map((f) => {
        if (f.isFollowed && !f.isSignedInToday) {
          newlySigned += 1;
          return {
            ...f,
            isSignedInToday: true,
            signStreak: f.signStreak + 1,
          };
        }
        return f;
      })
    );
    if (newlySigned > 0) {
      triggerHaptic('success');
    }
    return newlySigned;
  }, [triggerHaptic]);

  const toggleFollowForum = useCallback(
    (forumId: string) => {
      triggerHaptic('light');
      setForums((prev) =>
        prev.map((f) =>
          f.id === forumId ? { ...f, isFollowed: !f.isFollowed } : f
        )
      );
    },
    [triggerHaptic]
  );

  const toggleLikeThread = useCallback(
    (threadId: string) => {
      triggerHaptic('light');
      const already = likedThreadIds.includes(threadId);
      setLikedThreadIds((prev) =>
        already ? prev.filter((id) => id !== threadId) : [...prev, threadId]
      );
      setThreads((prev) =>
        prev.map((t) =>
          t.id === threadId
            ? { ...t, likes: Math.max(0, t.likes + (already ? -1 : 1)) }
            : t
        )
      );
    },
    [likedThreadIds, triggerHaptic]
  );

  const toggleBookmarkThread = useCallback(
    (threadId: string) => {
      triggerHaptic('light');
      setBookmarkedThreadIds((prev) =>
        prev.includes(threadId)
          ? prev.filter((id) => id !== threadId)
          : [threadId, ...prev]
      );
    },
    [triggerHaptic]
  );

  const toggleLikeFloor = useCallback(
    (threadId: string, floorId: string) => {
      triggerHaptic('light');
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          return {
            ...t,
            floors: t.floors.map((fl) => {
              if (fl.id !== floorId) return fl;
              const nextLiked = !fl.isLiked;
              return {
                ...fl,
                isLiked: nextLiked,
                likes: Math.max(0, fl.likes + (nextLiked ? 1 : -1)),
              };
            }),
          };
        })
      );
    },
    [triggerHaptic]
  );

  const toggleLikeSubReply = useCallback(
    (threadId: string, floorId: string, subReplyId: string) => {
      triggerHaptic('light');
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          return {
            ...t,
            floors: t.floors.map((fl) => {
              if (fl.id !== floorId) return fl;
              return {
                ...fl,
                subReplies: fl.subReplies.map((sr) => {
                  if (sr.id !== subReplyId) return sr;
                  const nextLiked = !sr.isLiked;
                  return {
                    ...sr,
                    isLiked: nextLiked,
                    likes: Math.max(0, sr.likes + (nextLiked ? 1 : -1)),
                  };
                }),
              };
            }),
          };
        })
      );
    },
    [triggerHaptic]
  );

  const addThread = useCallback(
    (input: {
      forumId: string;
      title: string;
      content: string;
      tags?: string[];
      media?: TiebaMedia[];
    }) => {
      const forum = forums.find((f) => f.id === input.forumId);
      if (!forum) return null;
      const cleanTitle = input.title.trim();
      const cleanContent = input.content.trim();
      if (!cleanTitle || !cleanContent) return null;

      const newThread: TiebaThread = {
        id: `t-local-${Date.now()}`,
        forumId: forum.id,
        forumName: forum.name,
        title: cleanTitle,
        excerpt:
          cleanContent.length > 72
            ? `${cleanContent.slice(0, 72)}...`
            : cleanContent,
        content: cleanContent,
        author: {
          id: 'u-me',
          name: session.displayName,
          nickname: session.displayName,
          avatarBg: session.avatarBg,
          avatarText: session.avatarChar,
          level: forum.userLevel,
          levelTitle: forum.userLevelTitle,
        },
        createdAt: '刚刚',
        lastReplyAt: '刚刚',
        location: '本地演示',
        views: 1,
        likes: 0,
        repliesCount: 0,
        tags: input.tags && input.tags.length > 0 ? input.tags : ['新帖'],
        media: input.media ?? [],
        floors: [],
      };
      triggerHaptic('success');
      setThreads((prev) => [newThread, ...prev]);
      setMyThreadIds((prev) => [newThread.id, ...prev]);
      return newThread;
    },
    [forums, session, triggerHaptic]
  );

  const saveWebViewSession = useCallback(
    async (input: { sourceHost: string; displayName?: string }) => {
      triggerHaptic('success');
      const now = new Date();
      const stamp = `${now.getMonth() + 1}月${now.getDate()}日 ${String(
        now.getHours()
      ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const name = input.displayName?.trim() || '贴吧网页用户';
      const nextSession: AuthSession = {
        isLoggedIn: true,
        displayName: name,
        handle: `@${input.sourceHost}`,
        bio: `已于 ${stamp} 在内置网页完成登录记录（凭证状态存放在系统钥匙串）`,
        mode: 'webview',
        avatarBg: palette.accent,
        avatarChar: name.slice(0, 1) || '吧',
        lastSignedInAt: stamp,
        sourceHost: input.sourceHost,
      };
      setSession(nextSession);
      const serialized = JSON.stringify(nextSession);
      try {
        if (Platform.OS === 'web') {
          await AsyncStorage.setItem(SECURE_SESSION_KEY, serialized);
        } else {
          await SecureStore.setItemAsync(SECURE_SESSION_KEY, serialized);
        }
      } catch {
        // Ignore storage failures.
      }
    },
    [palette.accent, triggerHaptic]
  );

  const signOutSession = useCallback(async () => {
    triggerHaptic('medium');
    setSession(GUEST_USER);
    setAccountForums([]);
    setAccountSyncError(null);
    setLiveForums([]);
    setLiveThreads([]);
    setLiveStatus('idle');
    setLiveNotice(null);
    setLiveLastUpdated(null);
    try {
      if (Platform.OS === 'web') {
        await AsyncStorage.removeItem(SECURE_SESSION_KEY);
      } else {
        await SecureStore.deleteItemAsync(SECURE_SESSION_KEY);
      }
    } catch {
      // Ignore.
    }
  }, [triggerHaptic]);

  const addFloorReply = useCallback(
    (threadId: string, content: string) => {
      const clean = content.trim();
      if (!clean) return;
      triggerHaptic('success');
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          const nextNum =
            t.floors.length > 0
              ? Math.max(...t.floors.map((f) => f.floorNumber)) + 1
              : 2;
          const forum = forums.find((f) => f.id === t.forumId);
          const newFloor: ThreadFloor = {
            id: `f-local-${Date.now()}`,
            floorNumber: nextNum,
            author: {
              id: 'u-me',
              name: session.displayName,
              nickname: session.displayName,
              avatarBg: session.avatarBg,
              avatarText: session.avatarChar,
              level: forum?.userLevel ?? 5,
              levelTitle: forum?.userLevelTitle ?? '吧友',
            },
            content: clean,
            createdAt: '刚刚',
            location: '本地演示',
            likes: 0,
            isLZ: t.author.id === 'u-me',
            subReplies: [],
            totalSubReplies: 0,
          };
          return {
            ...t,
            lastReplyAt: '刚刚',
            repliesCount: t.repliesCount + 1,
            floors: [...t.floors, newFloor],
          };
        })
      );
    },
    [forums, session, triggerHaptic]
  );

  const addSubReply = useCallback(
    (
      threadId: string,
      floorId: string,
      content: string,
      replyToName?: string
    ) => {
      const clean = content.trim();
      if (!clean) return;
      triggerHaptic('success');
      setThreads((prev) =>
        prev.map((t) => {
          if (t.id !== threadId) return t;
          const forum = forums.find((f) => f.id === t.forumId);
          return {
            ...t,
            lastReplyAt: '刚刚',
            floors: t.floors.map((fl) => {
              if (fl.id !== floorId) return fl;
              const newSub: SubReply = {
                id: `sr-local-${Date.now()}`,
                author: {
                  id: 'u-me',
                  name: session.displayName,
                  nickname: session.displayName,
                  avatarBg: session.avatarBg,
                  avatarText: session.avatarChar,
                  level: forum?.userLevel ?? 5,
                },
                replyToName,
                content: clean,
                createdAt: '刚刚',
                likes: 0,
                isLZ: t.author.id === 'u-me',
              };
              return {
                ...fl,
                subReplies: [...fl.subReplies, newSub],
                totalSubReplies: fl.totalSubReplies + 1,
              };
            }),
          };
        })
      );
    },
    [forums, session, triggerHaptic]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    triggerHaptic('light');
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
  }, [triggerHaptic]);

  const recordHistory = useCallback((threadId: string) => {
    setHistoryThreadIds((prev) => {
      const filtered = prev.filter((id) => id !== threadId);
      return [threadId, ...filtered].slice(0, 30);
    });
  }, []);

  const clearHistory = useCallback(() => {
    triggerHaptic('light');
    setHistoryThreadIds([]);
  }, [triggerHaptic]);

  const updateSettings = useCallback((partial: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const resetDemoData = useCallback(async () => {
    triggerHaptic('medium');
    setForums(INITIAL_FORUMS);
    setThreads(INITIAL_THREADS);
    setNotifications(INITIAL_NOTIFICATIONS);
    setLikedThreadIds(['t-102']);
    setBookmarkedThreadIds(['t-101', 't-105']);
    setHistoryThreadIds(['t-102', 't-103']);
    setMyThreadIds([]);
    setSettings(DEFAULT_SETTINGS);
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore.
    }
  }, [triggerHaptic]);

  const toggleSavedLiveKeyword = useCallback(
    (kw: string) => {
      const clean = kw.trim();
      if (!clean) return;
      triggerHaptic('light');
      setSavedLiveKeywords((prev) =>
        prev.includes(clean)
          ? prev.filter((item) => item !== clean)
          : [clean, ...prev]
      );
    },
    [triggerHaptic]
  );

  const applyAccountSync = useCallback(
    async (payload: AccountSyncPayload) => {
      setAccountSyncing(false);
      if (!payload.ok) {
        setAccountSyncError(
          payload.error || '未能同步百度账号关注的贴吧，请重新登录试试'
        );
        return;
      }

      const mapped = mapAccountForums(payload.forums);
      setAccountForums((prev) => {
        const cachedAvatars = new Map<string, string>();
        prev.forEach((f) => {
          if (f.avatarUrl) cachedAvatars.set(f.name, f.avatarUrl);
        });
        return mapped.map((f) => ({
          ...f,
          avatarUrl: f.avatarUrl || cachedAvatars.get(f.name),
        }));
      });
      setAccountSyncError(null);

      const now = new Date();
      const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      setLiveLastUpdated(stamp);

      const displayName = payload.userName || '百度贴吧账号';
      const userAvatarUrl = buildPortraitUrl(payload.userPortrait);
      const nextSession: AuthSession = {
        isLoggedIn: true,
        displayName,
        handle: '@tieba.baidu.com',
        bio: `已同步 ${mapped.length} 个百度账号关注吧（更新于 ${stamp}）`,
        mode: 'webview',
        avatarBg: palette.accent,
        avatarChar: displayName.slice(0, 1) || '吧',
        avatarUrl: userAvatarUrl || undefined,
        lastSignedInAt: stamp,
        sourceHost: 'tieba.baidu.com',
      };
      setSession(nextSession);
      try {
        const serialized = JSON.stringify(nextSession);
        if (Platform.OS === 'web') {
          await AsyncStorage.setItem(SECURE_SESSION_KEY, serialized);
        } else {
          await SecureStore.setItemAsync(SECURE_SESSION_KEY, serialized);
        }
      } catch {
        // Ignore Keychain save failure.
      }
      triggerHaptic('success');
    },
    [palette.accent, triggerHaptic]
  );

  const updateForumAvatar = useCallback(
    (forumName: string, avatarUrl: string) => {
      const cleanName = forumName.replace(/吧$/, '').trim();
      const cleanUrl = avatarUrl.trim();
      if (!cleanName || !cleanUrl) return;
      setAccountForums((prev) => {
        let changed = false;
        const next = prev.map((f) => {
          if (f.name === cleanName && f.avatarUrl !== cleanUrl) {
            changed = true;
            return { ...f, avatarUrl: cleanUrl };
          }
          return f;
        });
        return changed ? next : prev;
      });
    },
    []
  );

  // 自动补全「进吧」列表中缺少官方头像的关注贴吧（每批 4 个并发，获取后永久缓存）
  useEffect(() => {
    if (!hydrated || Platform.OS === 'web' || settings.dataSource !== 'live') {
      return;
    }
    const missing = accountForums
      .filter((f) => !f.avatarUrl)
      .slice(0, 24)
      .map((f) => f.name);
    if (missing.length === 0) return;

    let cancelled = false;
    (async () => {
      const updates = new Map<string, string>();
      for (let i = 0; i < missing.length && !cancelled; i += 4) {
        const batch = missing.slice(i, i + 4);
        const results = await Promise.allSettled(
          batch.map((name) => fetchForumAvatar(name))
        );
        results.forEach((res, idx) => {
          if (res.status === 'fulfilled' && res.value) {
            updates.set(batch[idx], res.value);
          }
        });
      }
      if (!cancelled && updates.size > 0) {
        setAccountForums((prev) =>
          prev.map((f) => {
            const found = updates.get(f.name);
            return found && !f.avatarUrl ? { ...f, avatarUrl: found } : f;
          })
        );
      }
    })();
    return () => {
      cancelled = true;
    };
    // Only re-run when the set of forums missing avatars changes in count/hydration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, settings.dataSource, accountForums.length]);

  const syncAccountForums = useCallback(() => {
    if (Platform.OS === 'web') {
      setAccountSyncError(
        '电脑浏览器无法共享百度登录态，请在 iPhone 的 Expo Go 中同步关注贴吧。'
      );
      return;
    }
    setAccountSyncError(null);
    setAccountSyncing(true);
    setSyncBridgeId((n) => n + 1);
  }, []);

  const refreshLiveHome = useCallback(
    async (overrideKeywords?: string[]) => {
      if (Platform.OS === 'web') {
        setLiveStatus('needs-action');
        setLiveNotice(
          '电脑浏览器因跨域限制无法直连百度贴吧接口，请在 iPhone 的 Expo Go 中查看实时帖子。'
        );
        return;
      }
      const targets =
        overrideKeywords ??
        (accountForums.length > 0
          ? accountForums.slice(0, 6).map((f) => f.name)
          : savedLiveKeywords);
      if (targets.length === 0) {
        setLiveStatus('idle');
        return;
      }
      setLiveStatus('loading');
      setLiveNotice(null);
      try {
        const res = await fetchLiveFeed(targets);
        const now = new Date();
        const stamp = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;
        if (res.forums.length > 0) {
          setLiveForums(res.forums);
          setAccountForums((prev) => {
            const byName = new Map<string, string>();
            res.forums.forEach((f) => {
              if (f.avatarUrl) byName.set(f.name, f.avatarUrl);
            });
            if (byName.size === 0) return prev;
            let changed = false;
            const next = prev.map((f) => {
              const u = byName.get(f.name);
              if (u && f.avatarUrl !== u) {
                changed = true;
                return { ...f, avatarUrl: u };
              }
              return f;
            });
            return changed ? next : prev;
          });
        }
        if (res.threads.length > 0) setLiveThreads(res.threads);
        if (res.threads.length > 0 || res.forums.length > 0) {
          setLiveStatus('ready');
          setLiveLastUpdated(stamp);
          setLiveNotice(
            res.errors.length > 0 ? `部分贴吧拉取失败：${res.errors[0]}` : null
          );
        } else {
          setLiveStatus('needs-action');
          setLiveNotice(res.errors[0] || '未能拉取到实时帖子，请检查网络或重试');
        }
      } catch (e) {
        setLiveStatus('needs-action');
        setLiveNotice(
          e instanceof Error ? e.message : '网络请求失败，请稍后重试'
        );
      }
    },
    [accountForums, savedLiveKeywords]
  );

  useEffect(() => {
    if (
      hydrated &&
      settings.dataSource === 'live' &&
      liveStatus === 'idle' &&
      (accountForums.length > 0 || savedLiveKeywords.length > 0)
    ) {
      refreshLiveHome();
    }
  }, [
    hydrated,
    settings.dataSource,
    liveStatus,
    accountForums.length,
    savedLiveKeywords.length,
    refreshLiveHome,
  ]);

  const value = useMemo<AppContextValue>(
    () => ({
      hydrated,
      palette,
      fontMultiplier,
      forums,
      threads,
      notifications,
      likedThreadIds,
      bookmarkedThreadIds,
      historyThreadIds,
      myThreadIds,
      settings,
      session,
      unreadCount,
      liveForums,
      liveThreads,
      liveStatus,
      liveNotice,
      liveLastUpdated,
      accountForums,
      accountSyncing,
      accountSyncError,
      applyAccountSync,
      syncAccountForums,
      updateForumAvatar,
      savedLiveKeywords,
      toggleSavedLiveKeyword,
      refreshLiveHome,
      triggerHaptic,
      toggleSignIn,
      signInAllFollowed,
      toggleFollowForum,
      toggleLikeThread,
      toggleBookmarkThread,
      toggleLikeFloor,
      toggleLikeSubReply,
      addThread,
      saveWebViewSession,
      signOutSession,
      addFloorReply,
      addSubReply,
      markNotificationRead,
      markAllNotificationsRead,
      recordHistory,
      clearHistory,
      updateSettings,
      resetDemoData,
    }),
    [
      hydrated,
      palette,
      fontMultiplier,
      forums,
      threads,
      notifications,
      likedThreadIds,
      bookmarkedThreadIds,
      historyThreadIds,
      myThreadIds,
      settings,
      session,
      unreadCount,
      liveForums,
      liveThreads,
      liveStatus,
      liveNotice,
      liveLastUpdated,
      accountForums,
      accountSyncing,
      accountSyncError,
      applyAccountSync,
      syncAccountForums,
      updateForumAvatar,
      savedLiveKeywords,
      toggleSavedLiveKeyword,
      refreshLiveHome,
      triggerHaptic,
      toggleSignIn,
      signInAllFollowed,
      toggleFollowForum,
      toggleLikeThread,
      toggleBookmarkThread,
      toggleLikeFloor,
      toggleLikeSubReply,
      addThread,
      saveWebViewSession,
      signOutSession,
      addFloorReply,
      addSubReply,
      markNotificationRead,
      markAllNotificationsRead,
      recordHistory,
      clearHistory,
      updateSettings,
      resetDemoData,
    ]
  );

  return (
    <AppContext.Provider value={value}>
      {children}
      {accountSyncing && syncBridgeId > 0 && (
        <AccountSyncBridge
          key={`sync-${syncBridgeId}`}
          onResult={applyAccountSync}
        />
      )}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
