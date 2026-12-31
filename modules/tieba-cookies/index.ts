import { requireOptionalNativeModule } from 'expo-modules-core';
import { Platform } from 'react-native';

export interface BaiduAuthCookies {
  bduss: string;
  stoken: string;
  baiduid: string;
  cookieCount: number;
}

interface TiebaCookiesNativeModule {
  getBaiduCookiesAsync: () => Promise<Partial<BaiduAuthCookies>>;
}

const NativeTiebaCookies =
  Platform.OS === 'ios'
    ? requireOptionalNativeModule<TiebaCookiesNativeModule>('TiebaCookies')
    : null;

export function isCookieReaderAvailable(): boolean {
  return Boolean(
    NativeTiebaCookies &&
      typeof NativeTiebaCookies.getBaiduCookiesAsync === 'function'
  );
}

export async function readBaiduCookies(): Promise<BaiduAuthCookies | null> {
  if (!NativeTiebaCookies?.getBaiduCookiesAsync) {
    return null;
  }
  try {
    const raw = await NativeTiebaCookies.getBaiduCookiesAsync();
    return {
      bduss: typeof raw?.bduss === 'string' ? raw.bduss.trim() : '',
      stoken: typeof raw?.stoken === 'string' ? raw.stoken.trim() : '',
      baiduid: typeof raw?.baiduid === 'string' ? raw.baiduid.trim() : '',
      cookieCount: typeof raw?.cookieCount === 'number' ? raw.cookieCount : 0,
    };
  } catch {
    return null;
  }
}
