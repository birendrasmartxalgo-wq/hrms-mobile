/**
 * Single source of truth for design tokens.
 * Mirrors design_screen/tokens.css 1:1.
 * Light + dark theme objects consumed by react-native-unistyles v3.
 */
import { Platform } from 'react-native';

const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  '2xl': 24,
  pill: 9999,
} as const;

const spacing = {
  none: 0,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  '2xl': 32,
  '3xl': 48,
} as const;

const typography = {
  fontFamily: Platform.select({
    ios: 'System',
    android: 'Roboto',
    default: 'System',
  }) as string,
  size: {
    xs: 11,
    sm: 12,
    base: 13,
    md: 14,
    lg: 16,
    xl: 18,
    '2xl': 22,
    '3xl': 28,
    '4xl': 34,
  },
  weight: {
    regular: '400' as const,
    medium: '500' as const,
    semibold: '600' as const,
    bold: '700' as const,
    extrabold: '800' as const,
  },
  letterSpacing: {
    tight: -0.5,
    base: 0,
    wide: 0.2,
    wider: 1.2,
  },
} as const;

// React Native shadows differ from CSS — express as platform-portable objects.
// elevation = Android, shadowColor/Offset/Opacity/Radius = iOS.
const shadow = {
  s1: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  s2: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  s3: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.08,
    shadowRadius: 32,
    elevation: 8,
  },
  primary: {
    shadowColor: '#5B5BF5',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.32,
    shadowRadius: 24,
    elevation: 6,
  },
} as const;

// Motion timings, in ms. Mirrors @keyframes durations in tokens.css.
const motion = {
  fade: 250,
  slideUp: 300,
  pop: 220,
  pulse: 1400,
  ripple: 2400,
} as const;

const brand = {
  primary: '#5B5BF5',
  primary600: '#4F46E5',
  primary700: '#4338CA',
  primary100: '#E8EAFE',
  primary50: '#F1F2FF',
} as const;

const opacity = {
  pressed: 0.85,
  disabled: 0.5,
  dimmed: 0.7,
} as const;

const zIndex = {
  base: 0,
  raised: 1,
  appBar: 2,
  dropdown: 10,
  modal: 50,
  overlay: 100,
  toast: 200,
} as const;

const gradients = {
  brand: ['#5B5BF5', '#7C3AED'] as const,
} as const;

export const lightTheme = {
  name: 'light' as const,
  colors: {
    ...brand,
    bg: '#F4F5F8',
    bgAlt: '#EEF0F4',
    surface: '#FFFFFF',
    surface2: '#FAFBFC',
    navBg: 'rgba(255,255,255,0.92)',

    text: '#0F172A',
    textMuted: '#64748B',
    textSoft: '#94A3B8',
    textFaint: '#CBD5E1',
    onPrimary: '#FFFFFF',

    border: '#E6E8EE',
    borderStrong: '#D6DAE3',

    success: '#16A34A',
    success50: '#ECFDF3',
    success100: '#D1FAE5',
    danger: '#EF4444',
    danger50: '#FEF2F2',
    danger100: '#FEE2E2',
    warn: '#F59E0B',
    warn50: '#FFFBEB',
    warn100: '#FEF3C7',
    warnText: '#B45309',
    info: '#0EA5E9',
    info50: '#F0F9FF',
    info100: '#E0F2FE',
    infoText: '#0369A1',
    violet100: '#EDE9FE',
    pink100: '#FCE7F3',

    overlay: 'rgba(15,23,42,0.45)',
    overlayStrong: 'rgba(15,23,42,0.55)',

    disabledBg: '#E6E8EE',
    disabledText: '#94A3B8',

    pink: '#EC4899',
    pink50: '#FCE7F3',
    pink700: '#BE185D',
    orange: '#F97316',
    orange50: '#FFF7ED',
    violet: '#7C3AED',
    violet50: '#F5F3FF',
    indigo100: '#E0E7FF',
    danger600: '#DC2626',

    status: {
      present:  { fg: '#16A34A', bg: '#D1FAE5' },
      absent:   { fg: '#EF4444', bg: '#FEE2E2' },
      leave:    { fg: '#4F46E5', bg: '#E0E7FF' },
      half:     { fg: '#B45309', bg: '#FEF3C7' },
      late:     { fg: '#7C3AED', bg: '#EDE9FE' },
      pending:  { fg: '#F59E0B', bg: '#FEF3C7' },
      approved: { fg: '#16A34A', bg: '#D1FAE5' },
      rejected: { fg: '#EF4444', bg: '#FEE2E2' },
      unknown:  { fg: '#64748B', bg: '#EEF0F4' },
    },
  },
  radii,
  spacing,
  typography,
  shadow,
  motion,
  opacity,
  zIndex,
  gradients,
};

export const darkTheme = {
  name: 'dark' as const,
  colors: {
    ...brand,
    primary50: 'rgba(91,91,245,0.12)',
    primary100: 'rgba(91,91,245,0.22)',

    bg: '#0B0F1A',
    bgAlt: '#161B2C',
    surface: '#161B2C',
    surface2: '#1F2538',
    navBg: 'rgba(11,15,26,0.92)',

    text: '#F1F5F9',
    textMuted: '#94A3B8',
    textSoft: '#64748B',
    textFaint: '#475569',
    onPrimary: '#FFFFFF',

    border: '#252B40',
    borderStrong: '#2F3650',

    success: '#16A34A',
    success50: 'rgba(22,163,74,0.12)',
    success100: 'rgba(22,163,74,0.22)',
    danger: '#EF4444',
    danger50: 'rgba(239,68,68,0.12)',
    danger100: 'rgba(239,68,68,0.22)',
    warn: '#F59E0B',
    warn50: 'rgba(245,158,11,0.12)',
    warn100: 'rgba(245,158,11,0.22)',
    warnText: '#FCD34D',
    info: '#0EA5E9',
    info50: 'rgba(14,165,233,0.12)',
    info100: 'rgba(14,165,233,0.22)',
    infoText: '#7DD3FC',
    violet100: 'rgba(124,58,237,0.22)',
    pink100: 'rgba(236,72,153,0.22)',

    overlay: 'rgba(0,0,0,0.55)',
    overlayStrong: 'rgba(0,0,0,0.7)',

    disabledBg: '#252B40',
    disabledText: '#475569',

    pink: '#EC4899',
    pink50: 'rgba(236,72,153,0.12)',
    pink700: '#F472B6',
    orange: '#F97316',
    orange50: 'rgba(249,115,22,0.12)',
    violet: '#7C3AED',
    violet50: 'rgba(124,58,237,0.12)',
    indigo100: 'rgba(79,70,229,0.22)',
    danger600: '#DC2626',

    status: {
      present:  { fg: '#4ADE80', bg: 'rgba(22,163,74,0.18)' },
      absent:   { fg: '#F87171', bg: 'rgba(239,68,68,0.18)' },
      leave:    { fg: '#818CF8', bg: 'rgba(79,70,229,0.18)' },
      half:     { fg: '#FCD34D', bg: 'rgba(245,158,11,0.18)' },
      late:     { fg: '#A78BFA', bg: 'rgba(124,58,237,0.18)' },
      pending:  { fg: '#FBBF24', bg: 'rgba(245,158,11,0.18)' },
      approved: { fg: '#4ADE80', bg: 'rgba(22,163,74,0.18)' },
      rejected: { fg: '#F87171', bg: 'rgba(239,68,68,0.18)' },
      unknown:  { fg: '#94A3B8', bg: 'rgba(100,116,139,0.18)' },
    },
  },
  radii,
  spacing,
  typography,
  shadow: {
    ...shadow,
    s1: { ...shadow.s1, shadowOpacity: 0.4 },
    s2: { ...shadow.s2, shadowOpacity: 0.45 },
    s3: { ...shadow.s3, shadowOpacity: 0.5 },
  },
  motion,
  opacity,
  zIndex,
  gradients,
};

export type AppTheme = typeof lightTheme | typeof darkTheme;
