export interface ThemeColors {
  primary: string;
  primaryDark: string;
  secondary: string;
  accent: string;
  background: string;
  card: string;
  cardAlt: string;
  text: string;
  textMuted: string;
  border: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  info: string;
  infoBg: string;
  demoBannerBg: string;
  demoBannerText: string;
  white: string;
}

export const lightColors: ThemeColors = {
  primary: '#6D28D9',
  primaryDark: '#4C1D95',
  secondary: '#0EA5E9',
  accent: '#7C3AED',
  background: '#EAF5FF',
  card: '#FFFFFF',
  cardAlt: '#F2F8FF',
  text: '#172033',
  textMuted: '#64748B',
  border: '#D5E8FA',
  success: '#059669',
  successBg: '#ECFDF5',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  danger: '#EF4444',
  dangerBg: '#FEE2E2',
  info: '#0284C7',
  infoBg: '#E0F2FE',
  demoBannerBg: '#F3E8FF',
  demoBannerText: '#6B21A8',
  white: '#FFFFFF',
};

export const darkColors: ThemeColors = {
  primary: '#8B5CF6',
  primaryDark: '#5B21B6',
  secondary: '#38BDF8',
  accent: '#A78BFA',
  background: '#0D1428',
  card: '#16203D',
  cardAlt: '#1E2C52',
  text: '#F1F5F9',
  textMuted: '#94A3B8',
  border: '#2B3B68',
  success: '#10B981',
  successBg: '#064E3B',
  warning: '#F59E0B',
  warningBg: '#451A03',
  danger: '#F87171',
  dangerBg: '#450A0A',
  info: '#38BDF8',
  infoBg: '#0C4A6E',
  demoBannerBg: '#2E1065',
  demoBannerText: '#E9D5FF',
  white: '#FFFFFF',
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
} as const;

export const radius = {
  sm: 10,
  md: 14,
  lg: 22,
  xl: 28,
  full: 999,
} as const;
