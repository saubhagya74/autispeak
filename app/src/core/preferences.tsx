import { createContext, useContext, type ReactNode } from 'react';

export type Language = 'en' | 'ne';
export type MessageStyle = 'short' | 'simple' | 'detailed';
export type DisplayMode = 'speak' | 'show';
export type ThemeName = 'calmLight' | 'calmDark' | 'highContrast';
export type TextScale = 1 | 1.25 | 1.5;

/** The user's communication preferences. Mirrors the backend profile shape. */
export interface Preferences {
  style: MessageStyle;
  language: Language;
  speechRate: number;
  voice: string;
  displayMode: DisplayMode;
  textScale: TextScale;
  theme: ThemeName;
  reduceMotion: boolean;
  aiEnabled: boolean;
  /** Local-only settings (not part of the backend profile). */
  syncPhrases: boolean;
  onboarded: boolean;
}

export const DEFAULT_PREFERENCES: Preferences = {
  style: 'simple',
  language: 'en',
  speechRate: 0.85,
  voice: 'en-US-AvaNeural',
  displayMode: 'speak',
  textScale: 1,
  theme: 'calmLight',
  reduceMotion: true,
  aiEnabled: true,
  syncPhrases: true,
  onboarded: false,
};

export interface PreferencesContextValue {
  prefs: Preferences;
  update: (patch: Partial<Preferences>) => void;
  reset: () => void;
}

const PreferencesContext = createContext<PreferencesContextValue>({
  prefs: DEFAULT_PREFERENCES,
  update: () => undefined,
  reset: () => undefined,
});

/** Provides preferences to the tree; persistence lives in preferences.service.ts. */
export function PreferencesProvider({ value, children }: { value: PreferencesContextValue; children: ReactNode }) {
  return <PreferencesContext.Provider value={value}>{children}</PreferencesContext.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext);
}
