import {
  INITIAL_FORUMS,
  INITIAL_NOTIFICATIONS,
  INITIAL_THREADS,
} from '@/data/mockTieba';
import type {
  TiebaForum,
  TiebaNotification,
  TiebaThread,
} from '@/types/tieba';

/**
 * 贴吧数据源统一契约层（Repository Interface）。
 *
 * 第一阶段使用 MockTiebaRepository 提供本地可交互演示数据；
 * 第二阶段接入真实贴吧数据时，只需新增 RealTiebaRepository 并实现同一接口，
 * 界面层（app/ 与 components/）无需大改。
 *
 * 注意：真实登录与任何安全验证（风控/验证码）应通过内置 WebView 由用户自行完成。
 */
export interface TiebaRepository {
  readonly mode: 'mock' | 'live';
  getForums(): Promise<TiebaForum[]>;
  getThreads(): Promise<TiebaThread[]>;
  getNotifications(): Promise<TiebaNotification[]>;
}

export class MockTiebaRepository implements TiebaRepository {
  readonly mode = 'mock' as const;

  async getForums(): Promise<TiebaForum[]> {
    return INITIAL_FORUMS;
  }

  async getThreads(): Promise<TiebaThread[]> {
    return INITIAL_THREADS;
  }

  async getNotifications(): Promise<TiebaNotification[]> {
    return INITIAL_NOTIFICATIONS;
  }
}

export const tiebaRepository: TiebaRepository = new MockTiebaRepository();
