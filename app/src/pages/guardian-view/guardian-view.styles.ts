import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    input: {
      minHeight: 64,
      borderRadius: t.radius.md,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontSize: t.font.heading,
      fontFamily: t.font.mono,
      letterSpacing: 4,
      textAlign: 'center',
    },
    muted: { color: t.colors.muted, fontSize: t.font.body },
    item: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: t.spacing.lg,
      gap: t.spacing.xs,
    },
    text: { color: t.colors.text, fontSize: t.font.title, fontWeight: '700', lineHeight: Math.round(t.font.title * 1.4) },
  });
