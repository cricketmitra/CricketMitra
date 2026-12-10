/**
 * CricketMitra – Unified Design System Tokens (Web & React Native)
 */

export const DESIGN_COLORS = {
  deepEmerald: '#102D24',
  actionGreen: '#16A36A',
  gold: '#F4B942',
  lightBg: '#F4F7F5',
  white: '#FFFFFF',
  darkText: '#17221D',
  mutedText: '#64748B',
  border: '#E2E8F0',
  inputBorder: '#CBD5E1',
  danger: '#DC2626',
  dangerBg: '#FEE2E2',
  warning: '#B45309',
  warningBg: '#FEF3C7',
  info: '#0369A1',
  infoBg: '#E0F2FE',
  successBg: '#ECFDF5',
} as const;

export const STATUS_COLORS: Record<string, { bg: string; text: string; border: string; label: string }> = {
  draft: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D', label: 'PENDING APPROVAL' },
  pending_approval: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D', label: 'PENDING APPROVAL' },
  pending: { bg: '#FEF3C7', text: '#92400E', border: '#FCD34D', label: 'PENDING' },
  registration_open: { bg: '#ECFDF5', text: '#065F46', border: '#6EE7B7', label: 'REGISTRATION OPEN' },
  published: { bg: '#ECFDF5', text: '#065F46', border: '#6EE7B7', label: 'PUBLISHED' },
  approved: { bg: '#ECFDF5', text: '#065F46', border: '#6EE7B7', label: 'APPROVED' },
  ongoing: { bg: '#DCFCE7', text: '#166534', border: '#4ADE80', label: 'LIVE / ONGOING' },
  in_progress: { bg: '#DCFCE7', text: '#166534', border: '#4ADE80', label: 'LIVE' },
  completed: { bg: '#F1F5F9', text: '#334155', border: '#CBD5E1', label: 'COMPLETED' },
  cancelled: { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5', label: 'REJECTED' },
  rejected: { bg: '#FEE2E2', text: '#991B1B', border: '#FCA5A5', label: 'REJECTED' },
};

export const SPACING = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const RADIUS = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  pill: 999,
} as const;

export const TYPOGRAPHY = {
  titleLg: 20,
  titleMd: 16,
  titleSm: 14,
  body: 13,
  caption: 11,
  badge: 10,
} as const;

export const ICON_SIZES = {
  sm: 14,
  md: 18,
  lg: 22,
} as const;
