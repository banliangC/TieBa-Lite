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

export interface TiebaJsonBridgeHandle {
  fetchPath: (path: string) => Promise<Record<string, unknown>>;
  fetchMoFloors: (
    tid: string,
    offset: number,
    onlyLZ: boolean
  ) => Promise<MoBackfillResult>;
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
  }));
  return null;
}
