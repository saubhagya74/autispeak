import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    body: { color: t.colors.text, fontSize: t.font.body, lineHeight: Math.round(t.font.body * 1.5) },
    hint: { color: t.colors.muted, fontSize: t.font.small, lineHeight: Math.round(t.font.small * 1.5) },
    input: {
      minHeight: t.touch,
      borderRadius: t.radius.md,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontSize: t.font.body,
      fontFamily: t.font.mono,
      paddingHorizontal: t.spacing.md,
    },
    statusRow: { flexDirection: 'row', alignItems: 'center', gap: t.spacing.sm },
    dot: { width: 16, height: 16, borderRadius: 8 },
    muted: { backgroundColor: t.colors.muted },
    warning: { backgroundColor: t.colors.warning },
    success: { backgroundColor: t.colors.success },
    danger: { backgroundColor: t.colors.danger },
    status: { color: t.colors.text, fontSize: t.font.body, fontWeight: '700', flexShrink: 1 },
    logRow: { borderTopWidth: 1, borderTopColor: t.colors.border, paddingVertical: t.spacing.xs },
    logMeta: { color: t.colors.muted, fontSize: t.font.small, fontFamily: t.font.mono },
    logText: { color: t.colors.text, fontSize: t.font.small, fontFamily: t.font.mono },
    logWarn: { color: t.colors.danger },
  });
