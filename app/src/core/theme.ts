import { useMemo } from 'react';
import { Platform } from 'react-native';

import type { CategoryId } from '../data/board';
import { usePreferences, type ThemeName } from './preferences';

/** Calm, low-stimulation palettes. No gradients, no saturated colours except in high contrast. */
export interface Palette {
  bg: string;
  surface: string;
  surfaceAlt: string;
  border: string;
  text: string;
  muted: string;
  primary: string;
  primaryText: string;
  success: string;
  danger: string;
  dangerText: string;
  warning: string;
  focus: string;
  showBg: string;
  showText: string;
}

const PALETTES: Record<ThemeName, Palette> = {
  calmLight: {
    bg: '#F6F4EF',
    surface: '#FFFFFF',
    surfaceAlt: '#EFECE5',
    border: '#D9D4CA',
    text: '#1F2A2E',
    muted: '#5D686C',
    primary: '#2F6F6A',
    primaryText: '#FFFFFF',
    success: '#3C7A4E',
    danger: '#A4473F',
    dangerText: '#FFFFFF',
    warning: '#8A6A1F',
    focus: '#2F6F6A',
    showBg: '#FFFFFF',
    showText: '#111111',
  },
  calmDark: {
    bg: '#121417',
    surface: '#1C2024',
    surfaceAlt: '#252A30',
    border: '#343B42',
    text: '#E7EAE8',
    muted: '#A3ACAA',
    primary: '#7FB7AE',
    primaryText: '#0E1A18',
    success: '#8CC79A',
    danger: '#E0918A',
    dangerText: '#1A0E0C',
    warning: '#D9BC74',
    focus: '#7FB7AE',
    showBg: '#000000',
    showText: '#FFFFFF',
  },
  highContrast: {
    bg: '#000000',
    surface: '#000000',
    surfaceAlt: '#1A1A1A',
    border: '#FFFFFF',
    text: '#FFFFFF',
    muted: '#FFFFFF',
    primary: '#FFE600',
    primaryText: '#000000',
    success: '#7CFF7C',
    danger: '#FF8A80',
    dangerText: '#000000',
    warning: '#FFE600',
    focus: '#FFE600',
    showBg: '#000000',
    showText: '#FFE600',
  },
};

/** Fitzgerald-key-inspired, muted category tints: `bg` fills the card, `accent` draws its border/tab. */
export type CategoryColors = Record<CategoryId | 'custom' | 'favorites', { bg: string; accent: string }>;

const CATEGORY_LIGHT: CategoryColors = {
  quick: { bg: '#F6E6EA', accent: '#B57A8A' },
  needs: { bg: '#FAE8D6', accent: '#C08A55' },
  feelings: { bg: '#E0EAF5', accent: '#6F8FB5' },
  sensory: { bg: '#E9E4F3', accent: '#8A7AB0' },
  requests: { bg: '#E1F0DE', accent: '#6E9A66' },
  activities: { bg: '#DCEFEB', accent: '#5E9C91' },
  people: { bg: '#F8EFCB', accent: '#B39A3E' },
  places: { bg: '#EEE4D8', accent: '#9C8266' },
  boundaries: { bg: '#F6DEDB', accent: '#B5675F' },
  custom: { bg: '#EAEFF1', accent: '#6C8790' },
  favorites: { bg: '#FFF4D6', accent: '#B8913A' },
};

const CATEGORY_DARK: CategoryColors = {
  quick: { bg: '#33282B', accent: '#C996A3' },
  needs: { bg: '#352B21', accent: '#D3A577' },
  feelings: { bg: '#232C37', accent: '#8FAACB' },
  sensory: { bg: '#2B2736', accent: '#A898C9' },
  requests: { bg: '#243023', accent: '#8DB884' },
  activities: { bg: '#203230', accent: '#7FB7AE' },
  people: { bg: '#34301F', accent: '#CDB766' },
  places: { bg: '#302A24', accent: '#B89E83' },
  boundaries: { bg: '#382624', accent: '#D08A82' },
  custom: { bg: '#262D30', accent: '#93ABB3' },
  favorites: { bg: '#36301F', accent: '#D6B45E' },
};

const HC_CARD = { bg: '#000000', accent: '#FFFFFF' };
const CATEGORY_HC: CategoryColors = {
  quick: HC_CARD,
  needs: HC_CARD,
  feelings: HC_CARD,
  sensory: HC_CARD,
  requests: HC_CARD,
  activities: HC_CARD,
  people: HC_CARD,
  places: HC_CARD,
  boundaries: HC_CARD,
  custom: HC_CARD,
  favorites: { bg: '#000000', accent: '#FFE600' },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };

/** Minimum touch target for every pressable (dp). */
export const TOUCH = 64;

const BASE_FONT = { small: 13, body: 16, title: 18, heading: 24, label: 15, show: 44 };

export interface Theme {
  name: ThemeName;
  dark: boolean;
  colors: Palette;
  category: CategoryColors;
  spacing: typeof spacing;
  radius: typeof radius;
  touch: number;
  scale: number;
  font: typeof BASE_FONT & { mono: string | undefined };
}

export function buildTheme(name: ThemeName, textScale: number): Theme {
  const font = Object.fromEntries(Object.entries(BASE_FONT).map(([k, v]) => [k, Math.round(v * textScale)])) as typeof BASE_FONT;
  return {
    name,
    dark: name !== 'calmLight',
    colors: PALETTES[name],
    category: name === 'calmLight' ? CATEGORY_LIGHT : name === 'calmDark' ? CATEGORY_DARK : CATEGORY_HC,
    spacing,
    radius,
    touch: TOUCH,
    scale: textScale,
    font: { ...font, mono: Platform.select({ android: 'monospace', ios: 'Menlo', default: 'monospace' }) },
  };
}

/** The current theme, derived from the user's theme + text-size preferences. */
export function useTheme(): Theme {
  const { prefs } = usePreferences();
  return useMemo(() => buildTheme(prefs.theme, prefs.textScale), [prefs.theme, prefs.textScale]);
}

/** Builds a `*.styles.ts` factory against the current theme (memoised per theme). */
export function useStyles<T>(factory: (theme: Theme) => T): T {
  const theme = useTheme();
  return useMemo(() => factory(theme), [factory, theme]);
}
