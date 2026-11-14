import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    chipsBox: { gap: t.spacing.sm },
    label: { color: t.colors.muted, fontSize: t.font.small, fontWeight: '700', textTransform: 'uppercase' },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
    chip: {
      borderRadius: t.radius.pill,
      borderWidth: 1,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.xs,
    },
    chipText: { color: t.colors.text, fontSize: t.font.body, fontWeight: '600' },
    loading: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.md, paddingVertical: t.spacing.lg },
    muted: { color: t.colors.muted, fontSize: t.font.body },
    small: { color: t.colors.muted, fontSize: t.font.small },
    body: { color: t.colors.text, fontSize: t.font.title, lineHeight: Math.round(t.font.title * 1.4) },
    sentence: { color: t.colors.text, fontSize: t.font.heading, fontWeight: '700', lineHeight: Math.round(t.font.heading * 1.35) },
    alternative: {
      gap: t.spacing.sm,
      paddingTop: t.spacing.md,
      borderTopWidth: 1,
      borderTopColor: t.colors.border,
    },
    altSentence: { color: t.colors.text, fontSize: t.font.title, fontWeight: '600', lineHeight: Math.round(t.font.title * 1.4) },
    final: { color: t.colors.text, fontSize: Math.round(t.font.heading * 1.25), fontWeight: '800', lineHeight: Math.round(t.font.heading * 1.6) },
    input: {
      minHeight: 120,
      borderRadius: t.radius.md,
      borderWidth: 2,
      borderColor: t.colors.primary,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontSize: t.font.title,
      padding: t.spacing.md,
      textAlignVertical: 'top',
    },
  });
