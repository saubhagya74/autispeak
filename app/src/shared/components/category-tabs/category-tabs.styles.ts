import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    row: { gap: t.spacing.sm, paddingVertical: t.spacing.xs },
    tab: {
      minHeight: t.touch,
      minWidth: t.touch + 16,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.xs,
      borderRadius: t.radius.lg,
      borderWidth: 2,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
    },
    selected: { borderWidth: 3 },
    icon: { width: 36, height: 36, backgroundColor: '#FFFFFF', borderRadius: 6 },
    label: { color: t.colors.text, fontSize: t.font.label, fontWeight: '600' },
    labelSelected: { fontWeight: '800' },
  });
