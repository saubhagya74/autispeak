import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    group: { gap: t.spacing.sm },
    title: { color: t.colors.text, fontSize: t.font.title, fontWeight: '700' },
    options: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
    option: {
      flexGrow: 1,
      flexBasis: 140,
      minHeight: t.touch,
      borderRadius: t.radius.lg,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.sm,
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.sm,
    },
    selected: { borderColor: t.colors.primary, borderWidth: 3, backgroundColor: t.colors.surfaceAlt },
    pressed: { opacity: 0.8 },
    dot: { color: t.colors.muted, fontSize: 20 },
    dotSelected: { color: t.colors.primary },
    texts: { flex: 1 },
    label: { color: t.colors.text, fontSize: t.font.body, fontWeight: '600' },
    labelSelected: { fontWeight: '800' },
    hint: { color: t.colors.muted, fontSize: t.font.small },
  });
