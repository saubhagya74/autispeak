import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    bar: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 0,
      paddingTop: t.spacing.md,
      paddingHorizontal: t.spacing.lg,
      backgroundColor: t.colors.surface,
      borderTopWidth: 2,
      borderTopColor: t.colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
    },
    text: { flex: 1, color: t.colors.text, fontSize: t.font.title, fontWeight: '600' },
    stop: {
      minHeight: t.touch,
      minWidth: 140,
      borderRadius: t.radius.lg,
      backgroundColor: t.colors.danger,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: t.spacing.lg,
    },
    stopText: { color: t.colors.dangerText, fontSize: t.font.title, fontWeight: '800' },
    pressed: { opacity: 0.8 },
  });
