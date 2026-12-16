/**
 * CricketMitra – Unified Design System Tokens (Web & React Native)
 */
export declare const DESIGN_COLORS: {
    readonly deepEmerald: "#102D24";
    readonly actionGreen: "#16A36A";
    readonly gold: "#F4B942";
    readonly lightBg: "#F4F7F5";
    readonly white: "#FFFFFF";
    readonly darkText: "#17221D";
    readonly mutedText: "#64748B";
    readonly border: "#E2E8F0";
    readonly inputBorder: "#CBD5E1";
    readonly danger: "#DC2626";
    readonly dangerBg: "#FEE2E2";
    readonly warning: "#B45309";
    readonly warningBg: "#FEF3C7";
    readonly info: "#0369A1";
    readonly infoBg: "#E0F2FE";
    readonly successBg: "#ECFDF5";
};
export declare const STATUS_COLORS: Record<string, {
    bg: string;
    text: string;
    border: string;
    label: string;
}>;
export declare const SPACING: {
    readonly xs: 4;
    readonly sm: 8;
    readonly md: 12;
    readonly lg: 16;
    readonly xl: 24;
    readonly xxl: 32;
};
export declare const RADIUS: {
    readonly sm: 8;
    readonly md: 12;
    readonly lg: 16;
    readonly xl: 24;
    readonly pill: 999;
};
export declare const TYPOGRAPHY: {
    readonly titleLg: 20;
    readonly titleMd: 16;
    readonly titleSm: 14;
    readonly body: 13;
    readonly caption: 11;
    readonly badge: 10;
};
export declare const ICON_SIZES: {
    readonly sm: 14;
    readonly md: 18;
    readonly lg: 22;
};
/**
 * Semantic theme tokens shared by web CSS variables and Flutter ThemeData.
 * Components must consume semantic roles (surface, text, border, status)
 * rather than scattering raw hex values.
 */
export declare const SEMANTIC_THEME: {
    readonly light: {
        readonly background: "#F4F7F5";
        readonly surface: "#FFFFFF";
        readonly surfaceMuted: "#F8FAFC";
        readonly textPrimary: "#0F1F17";
        readonly textSecondary: "#475569";
        readonly textMuted: "#64748B";
        readonly border: "#E2E8F0";
        readonly brand: "#102D24";
        readonly action: "#16A36A";
        readonly actionContrast: "#FFFFFF";
        readonly accent: "#F4B942";
        readonly danger: "#DC2626";
        readonly warning: "#B45309";
        readonly info: "#0369A1";
        readonly successBg: "#ECFDF5";
        readonly dangerBg: "#FEE2E2";
        readonly warningBg: "#FEF3C7";
        readonly infoBg: "#E0F2FE";
    };
    readonly dark: {
        readonly background: "#07140F";
        readonly surface: "#0E241C";
        readonly surfaceMuted: "#102D24";
        readonly textPrimary: "#F1F5F3";
        readonly textSecondary: "#C7D8D0";
        readonly textMuted: "#94B0A4";
        readonly border: "#1E4438";
        readonly brand: "#091A13";
        readonly action: "#22C58B";
        readonly actionContrast: "#04150F";
        readonly accent: "#F4B942";
        readonly danger: "#F87171";
        readonly warning: "#FBBF24";
        readonly info: "#38BDF8";
        readonly successBg: "#0F3A2A";
        readonly dangerBg: "#3B1717";
        readonly warningBg: "#3A2A0A";
        readonly infoBg: "#0C2C3D";
    };
};
export type ThemeModePreference = 'system' | 'light' | 'dark';
export declare const NOTIFICATION_JOB_STATUSES: readonly ["queued", "pending", "processing", "retrying", "sent", "delivered", "read", "failed", "cancelled", "opted_out"];
//# sourceMappingURL=tokens.d.ts.map