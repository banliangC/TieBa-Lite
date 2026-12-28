import type { AccentKey, FontScale } from '@/types/tieba';

export interface AccentOption {
  key: AccentKey;
  label: string;
  light: string;
  lightSoft: string;
  dark: string;
  darkSoft: string;
}

export const ACCENT_OPTIONS: AccentOption[] = [
  {
    key: 'blue',
    label: '经典蓝',
    light: '#007AFF',
    lightSoft: 'rgba(0, 122, 255, 0.10)',
    dark: '#0A84FF',
    darkSoft: 'rgba(10, 132, 255, 0.18)',
  },
  {
    key: 'teal',
    label: '海雾青',
    light: '#0D9488',
    lightSoft: 'rgba(13, 148, 136, 0.11)',
    dark: '#2DD4BF',
    darkSoft: 'rgba(45, 212, 191, 0.18)',
  },
  {
    key: 'green',
    label: '森林绿',
    light: '#16A34A',
    lightSoft: 'rgba(22, 163, 74, 0.11)',
    dark: '#4ADE80',
    darkSoft: 'rgba(74, 222, 128, 0.18)',
  },
  {
    key: 'coral',
    label: '珊瑚橙',
    light: '#EA580C',
    lightSoft: 'rgba(234, 88, 12, 0.11)',
    dark: '#FB923C',
    darkSoft: 'rgba(251, 146, 60, 0.18)',
  },
  {
    key: 'slate',
    label: '石墨灰',
    light: '#334155',
    lightSoft: 'rgba(51, 65, 85, 0.11)',
    dark: '#CBD5E1',
    darkSoft: 'rgba(203, 213, 225, 0.18)',
  },
];

export function resolvePalette(
  isDark: boolean,
  accentKey: AccentKey = 'blue'
): AppPalette {
  const base = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  const opt =
    ACCENT_OPTIONS.find((item) => item.key === accentKey) ?? ACCENT_OPTIONS[0];
  return {
    ...base,
    accent: isDark ? opt.dark : opt.light,
    accentSoft: isDark ? opt.darkSoft : opt.lightSoft,
  };
}

export interface AppPalette {
  isDark: boolean;
  background: string;
  outerCanvas: string;
  surface: string;
  surfaceAlt: string;
  surfaceElevated: string;
  separator: string;
  text: string;
  textSecondary: string;
  textTertiary: string;
  accent: string;
  accentSoft: string;
  accentText: string;
  danger: string;
  dangerSoft: string;
  success: string;
  successSoft: string;
  warning: string;
  warningSoft: string;
  gold: string;
  goldSoft: string;
  tabBarBg: string;
  headerBg: string;
  inputBg: string;
  blurTint: 'light' | 'dark';
}

export const LIGHT_PALETTE: AppPalette = {
  isDark: false,
  background: '#F2F2F7',
  outerCanvas: '#E5E5EA',
  surface: '#FFFFFF',
  surfaceAlt: '#F5F5FA',
  surfaceElevated: '#FFFFFF',
  separator: 'rgba(60, 60, 67, 0.13)',
  text: '#1C1C1E',
  textSecondary: '#636366',
  textTertiary: '#8E8E93',
  accent: '#007AFF',
  accentSoft: 'rgba(0, 122, 255, 0.10)',
  accentText: '#FFFFFF',
  danger: '#FF3B30',
  dangerSoft: 'rgba(255, 59, 48, 0.10)',
  success: '#34C759',
  successSoft: 'rgba(52, 199, 89, 0.12)',
  warning: '#FF9500',
  warningSoft: 'rgba(255, 149, 0, 0.12)',
  gold: '#D97706',
  goldSoft: 'rgba(245, 158, 11, 0.14)',
  tabBarBg: 'rgba(249, 249, 251, 0.86)',
  headerBg: 'rgba(242, 242, 247, 0.88)',
  inputBg: 'rgba(118, 118, 128, 0.11)',
  blurTint: 'light',
};

export const DARK_PALETTE: AppPalette = {
  isDark: true,
  background: '#000000',
  outerCanvas: '#0A0A0C',
  surface: '#1C1C1E',
  surfaceAlt: '#262629',
  surfaceElevated: '#2C2C2E',
  separator: 'rgba(84, 84, 88, 0.48)',
  text: '#F2F2F7',
  textSecondary: '#AEAEB2',
  textTertiary: '#636366',
  accent: '#0A84FF',
  accentSoft: 'rgba(10, 132, 255, 0.18)',
  accentText: '#FFFFFF',
  danger: '#FF453A',
  dangerSoft: 'rgba(255, 69, 58, 0.18)',
  success: '#30D158',
  successSoft: 'rgba(48, 209, 88, 0.18)',
  warning: '#FF9F0A',
  warningSoft: 'rgba(255, 159, 10, 0.18)',
  gold: '#FBBF24',
  goldSoft: 'rgba(251, 191, 36, 0.18)',
  tabBarBg: 'rgba(22, 22, 24, 0.86)',
  headerBg: 'rgba(0, 0, 0, 0.84)',
  inputBg: 'rgba(118, 118, 128, 0.24)',
  blurTint: 'dark',
};

export const FONT_SCALE_MULTIPLIER: Record<FontScale, number> = {
  small: 0.92,
  normal: 1,
  large: 1.12,
};

export const FONT_SCALE_LABEL: Record<FontScale, string> = {
  small: '偏小',
  normal: '标准',
  large: '偏大',
};

export const RADIUS = {
  card: 16,
  control: 12,
  pill: 999,
  media: 12,
  sheet: 24,
} as const;

export function formatCount(count: number): string {
  if (count >= 10000) {
    return `${(count / 10000).toFixed(1).replace(/\.0$/, '')}万`;
  }
  return String(count);
}
