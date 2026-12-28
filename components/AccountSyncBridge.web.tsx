import { useEffect } from 'react';

import type { AccountSyncPayload } from '@/lib/accountSyncScript';

interface AccountSyncBridgeProps {
  onResult: (payload: AccountSyncPayload) => void;
}

export function AccountSyncBridge({ onResult }: AccountSyncBridgeProps) {
  useEffect(() => {
    onResult({
      type: 'qingba_account_sync',
      ok: false,
      needsLogin: false,
      userName: '',
      forums: [],
      error: '电脑浏览器无法共享百度登录态，请在 iPhone 的 Expo Go 中同步账号关注吧。',
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
