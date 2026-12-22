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
  primary: '#0284C7',
  primaryDark: '#0369A1',
  secondary: '#0EA5E9',
  accent: '#0369A1',
  background: '#F2F9FF',
  card: '#FFFFFF',
  cardAlt: '#E8F4FF',
  text: '#0F172A',
  textMuted: '#64748B',
  border: '#BAE6FD',
  success: '#059669',
  successBg: '#ECFDF5',
  warning: '#D97706',
  warningBg: '#FEF3C7',
  danger: '#DC2626',
  dangerBg: '#FEE2E2',
  info: '#0284C7',
  infoBg: '#E0F2FE',
  demoBannerBg: '#E0F2FE',
  demoBannerText: '#0369A1',
  white: '#FFFFFF',
};

export const darkColors: ThemeColors = {
  primary: '#0EA5E9',
  primaryDark: '#0284C7',
  secondary: '#38BDF8',
  accent: '#0284C7',
  background: '#0B192C',
  card: '#132642',
  cardAlt: '#1B355B',
  text: '#F1F5F9',
  textMuted: '#94A3B8',
  border: '#274C7E',
  success: '#10B981',
  successBg: '#064E3B',
  warning: '#F59E0B',
  warningBg: '#451A03',
  danger: '#F87171',
  dangerBg: '#450A0A',
  info: '#38BDF8',
  infoBg: '#0C4A6E',
  demoBannerBg: '#0C4A6E',
  demoBannerText: '#E0F2FE',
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
