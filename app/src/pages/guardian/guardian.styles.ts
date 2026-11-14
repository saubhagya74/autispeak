import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    body: { color: t.colors.text, fontSize: t.font.body, lineHeight: Math.round(t.font.body * 1.5) },
    muted: { color: t.colors.muted, fontSize: t.font.body },
    code: {
      color: t.colors.text,
      fontSize: Math.round(t.font.heading * 1.6),
      fontFamily: t.font.mono,
      fontWeight: '800',
      letterSpacing: 6,
      textAlign: 'center',
      paddingVertical: t.spacing.md,
    },
  });
