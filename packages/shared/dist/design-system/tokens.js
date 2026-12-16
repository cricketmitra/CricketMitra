"use strict";
/**
 * CricketMitra – Unified Design System Tokens (Web & React Native)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.NOTIFICATION_JOB_STATUSES = exports.SEMANTIC_THEME = exports.ICON_SIZES = exports.TYPOGRAPHY = exports.RADIUS = exports.SPACING = exports.STATUS_COLORS = exports.DESIGN_COLORS = void 0;
exports.DESIGN_COLORS = {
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
};
exports.STATUS_COLORS = {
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
exports.SPACING = {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    xxl: 32,
};
exports.RADIUS = {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    pill: 999,
};
exports.TYPOGRAPHY = {
    titleLg: 20,
    titleMd: 16,
    titleSm: 14,
    body: 13,
    caption: 11,
    badge: 10,
};
exports.ICON_SIZES = {
    sm: 14,
    md: 18,
    lg: 22,
};
/**
 * Semantic theme tokens shared by web CSS variables and Flutter ThemeData.
 * Components must consume semantic roles (surface, text, border, status)
 * rather than scattering raw hex values.
 */
exports.SEMANTIC_THEME = {
    light: {
        background: '#F4F7F5',
        surface: '#FFFFFF',
        surfaceMuted: '#F8FAFC',
        textPrimary: '#0F1F17',
        textSecondary: '#475569',
        textMuted: '#64748B',
        border: '#E2E8F0',
        brand: '#102D24',
        action: '#16A36A',
        actionContrast: '#FFFFFF',
        accent: '#F4B942',
        danger: '#DC2626',
        warning: '#B45309',
        info: '#0369A1',
        successBg: '#ECFDF5',
        dangerBg: '#FEE2E2',
        warningBg: '#FEF3C7',
        infoBg: '#E0F2FE',
    },
    dark: {
        background: '#07140F',
        surface: '#0E241C',
        surfaceMuted: '#102D24',
        textPrimary: '#F1F5F3',
        textSecondary: '#C7D8D0',
        textMuted: '#94B0A4',
        border: '#1E4438',
        brand: '#091A13',
        action: '#22C58B',
        actionContrast: '#04150F',
        accent: '#F4B942',
        danger: '#F87171',
        warning: '#FBBF24',
        info: '#38BDF8',
        successBg: '#0F3A2A',
        dangerBg: '#3B1717',
        warningBg: '#3A2A0A',
        infoBg: '#0C2C3D',
    },
};
exports.NOTIFICATION_JOB_STATUSES = [
    'queued',
    'pending',
    'processing',
    'retrying',
    'sent',
    'delivered',
    'read',
    'failed',
    'cancelled',
    'opted_out',
];
//# sourceMappingURL=tokens.js.map