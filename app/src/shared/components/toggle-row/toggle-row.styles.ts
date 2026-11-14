import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    row: {
      minHeight: t.touch,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      paddingVertical: t.spacing.sm,
    },
    pressed: { opacity: 0.8 },
    texts: { flex: 1, gap: 2 },
    label: { color: t.colors.text, fontSize: t.font.body, fontWeight: '700' },
    hint: { color: t.colors.muted, fontSize: t.font.small },
    pill: {
      minWidth: 72,
      minHeight: 40,
      borderRadius: t.radius.pill,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: t.spacing.md,
    },
    pillOn: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    pillOff: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    pillText: { color: t.colors.text, fontSize: t.font.body, fontWeight: '700' },
    pillTextOn: { color: t.colors.primaryText },
  });
