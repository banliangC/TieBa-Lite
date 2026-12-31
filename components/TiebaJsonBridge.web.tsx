import type React from 'react';
import { useImperativeHandle } from 'react';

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

export function TiebaJsonBridge({
  ref,
}: {
  ref?: React.Ref<TiebaJsonBridgeHandle>;
}) {
  useImperativeHandle(ref, () => ({
    fetchPath: async () => {
      throw new Error('WEB_UNSUPPORTED');
    },
    fetchMoFloors: async () => ({ floors: [], diag: 'web_unsupported' }),
    postReply: async () => ({
      ok: false,
      message: '电脑浏览器预览不支持发帖/回帖，请在 iPhone 的 Expo Go 中使用',
    }),
    postThread: async () => ({
      ok: false,
      message: '电脑浏览器预览不支持发帖/回帖，请在 iPhone 的 Expo Go 中使用',
    }),
  }));
  return null;
}
