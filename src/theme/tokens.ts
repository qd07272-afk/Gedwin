import { ColorSchemeName } from 'react-native';
import { ThemeMode } from '@/types/domain';

export interface AppThemeTokens {
  isDark: boolean;
  bgCanvas: string;
  bgSurface: string;
  bgElevated: string;
  bgSubtle: string;
  borderSubtle: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  brandPrimary: string;
  positive: string;
  positiveBg: string;
  expense: string;
  expenseBg: string;
  amber: string;
  amberBg: string;
  heroGradientStart: string;
  heroGradientEnd: string;
  neonPrimary: [string, string];
  neonPositive: [string, string];
  neonExpense: [string, string];
  neonAmber: [string, string];
  neonViolet: [string, string];
  neonGlowPrimary: string;
  neonGlowPositive: string;
  neonGlowExpense: string;
  neonGlowAmber: string;
  neonGlowViolet: string;
}

export const LIGHT_THEME: AppThemeTokens = {
  isDark: false,
  bgCanvas: '#F5F7FA',
  bgSurface: '#FFFFFF',
  bgElevated: '#FFFFFF',
  bgSubtle: '#EDF1F7',
  borderSubtle: '#E2E8F0',
  textPrimary: '#0F172A',
  textSecondary: '#64748B',
  textMuted: '#94A3B8',
  brandPrimary: '#2563EB',
  positive: '#10B981',
  positiveBg: '#DCFCE7',
  expense: '#F43F5E',
  expenseBg: '#FFE4E6',
  amber: '#F59E0B',
  amberBg: '#FEF3C7',
  heroGradientStart: '#0F172A',
  heroGradientEnd: '#1E3A8A',
  neonPrimary: ['#00D2FF', '#2563EB'],
  neonPositive: ['#00E5A3', '#059669'],
  neonExpense: ['#FF5E7E', '#E11D48'],
  neonAmber: ['#FFB800', '#EA580C'],
  neonViolet: ['#A855F7', '#3B82F6'],
  neonGlowPrimary: '#00C6FF',
  neonGlowPositive: '#10B981',
  neonGlowExpense: '#FF3D77',
  neonGlowAmber: '#F59E0B',
  neonGlowViolet: '#8B5CF6',
};

export const DARK_THEME: AppThemeTokens = {
  isDark: true,
  bgCanvas: '#070B14',
  bgSurface: '#111827',
  bgElevated: '#172033',
  bgSubtle: '#1E293B',
  borderSubtle: '#263449',
  textPrimary: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
  brandPrimary: '#38BDF8',
  positive: '#00F5A0',
  positiveBg: '#042F24',
  expense: '#FF4D8D',
  expenseBg: '#420922',
  amber: '#FFC83D',
  amberBg: '#3D2005',
  heroGradientStart: '#0B132B',
  heroGradientEnd: '#1D2B64',
  neonPrimary: ['#06B6D4', '#2563EB'],
  neonPositive: ['#10B981', '#047857'],
  neonExpense: ['#F43F5E', '#BE123C'],
  neonAmber: ['#F59E0B', '#D97706'],
  neonViolet: ['#9333EA', '#4F46E5'],
  neonGlowPrimary: '#00F0FF',
  neonGlowPositive: '#00FFA3',
  neonGlowExpense: '#FF3D8B',
  neonGlowAmber: '#FFB800',
  neonGlowViolet: '#C026D3',
};

export function resolveTheme(
  mode: ThemeMode,
  systemScheme: ColorSchemeName | null | undefined
): AppThemeTokens {
  if (mode === 'dark') return DARK_THEME;
  if (mode === 'light') return LIGHT_THEME;
  return systemScheme === 'dark' ? DARK_THEME : LIGHT_THEME;
}
