import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    top: {
      paddingHorizontal: t.spacing.lg,
      paddingTop: t.spacing.md,
      paddingBottom: t.spacing.sm,
      gap: t.spacing.sm,
      borderBottomWidth: 1,
      borderBottomColor: t.colors.border,
    },
    statusRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    count: { color: t.colors.muted, fontSize: t.font.small, fontWeight: '600' },
    scroll: { flex: 1 },
    content: { padding: t.spacing.lg, gap: t.spacing.md, paddingBottom: 120 },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: t.spacing.sm },
    sectionTitle: { color: t.colors.text, fontSize: t.font.title, fontWeight: '800' },
    muted: { color: t.colors.muted, fontSize: t.font.body },
    favorites: { gap: t.spacing.sm },
    searchRow: { flexDirection: 'row', gap: t.spacing.sm, alignItems: 'center' },
    search: {
      flex: 1,
      minHeight: 56,
      borderRadius: t.radius.lg,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontSize: t.font.body,
      paddingHorizontal: t.spacing.lg,
    },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
    emptyCustom: { gap: t.spacing.sm },
    nav: {
      flexDirection: 'row',
      gap: t.spacing.xs,
      paddingHorizontal: t.spacing.sm,
      paddingTop: t.spacing.sm,
      paddingBottom: t.spacing.sm,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
      backgroundColor: t.colors.surface,
    },
  });
