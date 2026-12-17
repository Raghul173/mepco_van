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
  primary: '#142B4A',
  primaryDark: '#0D1E35',
  secondary: '#2563EB',
  accent: '#14B8A6',
  background: '#F5F7FB',
  card: '#FFFFFF',
  cardAlt: '#EEF2F8',
  text: '#172033',
  textMuted: '#64748B',
  border: '#E2E8F0',
  success: '#059669',
  successBg: '#ECFDF5',
  warning: '#D97706',
  warningBg: '#FFFBEB',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  info: '#2563EB',
  infoBg: '#EFF6FF',
  demoBannerBg: '#FEF3C7',
  demoBannerText: '#92400E',
  white: '#FFFFFF',
};

export const darkColors: ThemeColors = {
  primary: '#1E3A5F',
  primaryDark: '#0B1626',
  secondary: '#3B82F6',
  accent: '#2DD4BF',
  background: '#0B1220',
  card: '#131E31',
  cardAlt: '#1B2A42',
  text: '#F1F5F9',
  textMuted: '#94A3B8',
  border: '#25354F',
  success: '#10B981',
  successBg: '#064E3B',
  warning: '#F59E0B',
  warningBg: '#451A03',
  danger: '#F87171',
  dangerBg: '#450A0A',
  info: '#60A5FA',
  infoBg: '#172554',
  demoBannerBg: '#451A03',
  demoBannerText: '#FDE68A',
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
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  full: 999,
} as const;
