export const Colors = {
  light: {
    background: '#f8fafc',
    surface: '#ffffff',
    surfaceAlt: '#f1f5f9',
    foreground: '#0f172a',
    foregroundMuted: '#64748b',
    foregroundSubtle: '#94a3b8',
    border: '#e2e8f0',
    borderFocus: '#6366f1',

    primary: '#6366f1',
    primaryDark: '#4f46e5',
    primaryLight: '#eef2ff',

    violet: '#7c3aed',
    violetLight: '#f5f3ff',

    success: '#10b981',
    successDark: '#059669',
    successLight: '#ecfdf5',

    danger: '#f43f5e',
    dangerDark: '#e11d48',
    dangerLight: '#fff1f2',

    warning: '#f59e0b',
    warningLight: '#fffbeb',

    completed: '#94a3b8',
    completedBg: '#f1f5f9',

    shadow: 'rgba(15, 23, 42, 0.06)',
    shadowMd: 'rgba(15, 23, 42, 0.10)',
  },
  dark: {
    background: '#0d0f14',
    surface: '#161b27',
    surfaceAlt: '#1e2535',
    foreground: '#f1f5f9',
    foregroundMuted: '#94a3b8',
    foregroundSubtle: '#64748b',
    border: '#252d3d',
    borderFocus: '#6366f1',

    primary: '#818cf8',
    primaryDark: '#6366f1',
    primaryLight: '#1e1f3a',

    violet: '#a78bfa',
    violetLight: '#2d1f4e',

    success: '#34d399',
    successDark: '#10b981',
    successLight: '#052e16',

    danger: '#fb7185',
    dangerDark: '#f43f5e',
    dangerLight: '#1f0a10',

    warning: '#fbbf24',
    warningLight: '#1c1200',

    completed: '#475569',
    completedBg: '#1e2535',

    shadow: 'rgba(0, 0, 0, 0.3)',
    shadowMd: 'rgba(0, 0, 0, 0.5)',
  },
};

export const CATEGORY_COLORS = {
  general:  '#64748b',
  work:     '#6366f1',
  personal: '#8b5cf6',
  shopping: '#10b981',
  urgent:   '#f43f5e',
};

export const CATEGORY_LIGHT_COLORS = {
  general:  '#f1f5f9',
  work:     '#eef2ff',
  personal: '#f5f3ff',
  shopping: '#ecfdf5',
  urgent:   '#fff1f2',
};

// Feather icon names for each category
export const CATEGORY_ICON_NAMES = {
  general:  'clipboard',
  work:     'briefcase',
  personal: 'user',
  shopping: 'shopping-bag',
  urgent:   'alert-circle',
};

export const getCategoryColor = (category) =>
  CATEGORY_COLORS[category?.toLowerCase()] || '#8b5cf6';

export const getCategoryLightColor = (category) =>
  CATEGORY_LIGHT_COLORS[category?.toLowerCase()] || '#f5f3ff';

export const getCategoryIconName = (category) =>
  CATEGORY_ICON_NAMES[category?.toLowerCase()] || 'tag';

// ─── Priority ────────────────────────────────────────────────────────────────

export const PRIORITY_CONFIG = {
  none:   { label: 'None',   color: '#94a3b8', bgLight: '#f1f5f9', bgDark: '#1e2535', iconName: 'minus' },
  low:    { label: 'Low',    color: '#10b981', bgLight: '#ecfdf5', bgDark: '#052e16', iconName: 'arrow-down' },
  medium: { label: 'Medium', color: '#f59e0b', bgLight: '#fffbeb', bgDark: '#2d1f04', iconName: 'minus' },
  high:   { label: 'High',   color: '#f43f5e', bgLight: '#fff1f2', bgDark: '#1f0a10', iconName: 'arrow-up' },
};

export const getPriorityConfig = (priority) =>
  PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.none;
