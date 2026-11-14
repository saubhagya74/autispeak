import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: t.spacing.lg,
      gap: t.spacing.md,
    },
    title: { color: t.colors.text, fontSize: t.font.title, fontWeight: '700' },
    subtitle: { color: t.colors.muted, fontSize: t.font.body, marginTop: -t.spacing.xs },
  });
