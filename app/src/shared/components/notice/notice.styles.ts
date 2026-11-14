import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    box: {
      borderRadius: t.radius.md,
      padding: t.spacing.md,
      borderWidth: 1,
      borderLeftWidth: 6,
      backgroundColor: t.colors.surfaceAlt,
    },
    text: { fontSize: t.font.body, color: t.colors.text, lineHeight: Math.round(t.font.body * 1.4) },
    info: { borderColor: t.colors.primary },
    success: { borderColor: t.colors.success },
    warning: { borderColor: t.colors.warning },
    error: { borderColor: t.colors.danger },
  });
