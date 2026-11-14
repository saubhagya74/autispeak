import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    badge: {
      alignSelf: 'flex-start',
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surfaceAlt,
      paddingHorizontal: t.spacing.md,
      paddingVertical: 2,
    },
    accent: { borderColor: t.colors.primary },
    text: { color: t.colors.text, fontSize: t.font.small, fontWeight: '700' },
  });
