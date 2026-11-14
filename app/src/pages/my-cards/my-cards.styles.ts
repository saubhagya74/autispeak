import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    previewRow: { flexDirection: 'row', gap: t.spacing.md, alignItems: 'center' },
    preview: { width: 120, height: 120, borderRadius: t.radius.md },
    previewEmpty: { backgroundColor: t.colors.surfaceAlt, borderWidth: 2, borderColor: t.colors.border, borderStyle: 'dashed' },
    photoButtons: { flex: 1, gap: t.spacing.sm },
    label: { color: t.colors.text, fontSize: t.font.body, fontWeight: '700' },
    input: {
      minHeight: 56,
      borderRadius: t.radius.md,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontSize: t.font.title,
      paddingHorizontal: t.spacing.md,
    },
    muted: { color: t.colors.muted, fontSize: t.font.body },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: t.spacing.md,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.lg,
      borderWidth: 1,
      borderColor: t.colors.border,
      padding: t.spacing.md,
    },
    itemText: { flex: 1 },
    itemLabel: { color: t.colors.text, fontSize: t.font.title, fontWeight: '700' },
  });
