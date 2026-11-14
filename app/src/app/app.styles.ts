import { DarkTheme, DefaultTheme, type Theme as NavigationTheme } from '@react-navigation/native';
import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { StyleSheet } from 'react-native';

import type { Theme } from '../core/theme';

export function navigationTheme(t: Theme): NavigationTheme {
  const base = t.dark ? DarkTheme : DefaultTheme;
  return {
    ...base,
    colors: {
      ...base.colors,
      background: t.colors.bg,
      card: t.colors.surface,
      text: t.colors.text,
      border: t.colors.border,
      primary: t.colors.primary,
      notification: t.colors.danger,
    },
  };
}

/** No motion when the user asked for reduced motion; otherwise only a gentle fade. */
export function screenOptions(t: Theme, reduceMotion: boolean): NativeStackNavigationOptions {
  return {
    headerStyle: { backgroundColor: t.colors.surface },
    headerTintColor: t.colors.text,
    headerTitleStyle: { fontWeight: '700', fontSize: t.font.title },
    headerShadowVisible: false,
    contentStyle: { backgroundColor: t.colors.bg },
    animation: reduceMotion ? 'none' : 'fade',
  };
}

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    root: { flex: 1, backgroundColor: t.colors.bg },
    loading: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.bg },
  });
