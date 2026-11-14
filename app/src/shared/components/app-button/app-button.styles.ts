import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    base: {
      minHeight: t.touch,
      minWidth: t.touch,
      paddingHorizontal: t.spacing.lg,
      paddingVertical: t.spacing.sm,
      borderRadius: t.radius.lg,
      borderWidth: 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    compact: { minHeight: 52, paddingHorizontal: t.spacing.md },
    grow: { flexGrow: 1 },
    content: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    primary: { backgroundColor: t.colors.primary, borderColor: t.colors.primary },
    secondary: { backgroundColor: t.colors.surface, borderColor: t.colors.border },
    danger: { backgroundColor: t.colors.danger, borderColor: t.colors.danger },
    quiet: { backgroundColor: 'transparent', borderColor: 'transparent' },
    pressed: { opacity: 0.8 },
    disabled: { opacity: 0.45 },
    label: { fontSize: t.font.body, fontWeight: '700', textAlign: 'center' },
    primaryLabel: { color: t.colors.primaryText },
    secondaryLabel: { color: t.colors.text },
    dangerLabel: { color: t.colors.dangerText },
    quietLabel: { color: t.colors.primary, textDecorationLine: 'underline' },
  });
