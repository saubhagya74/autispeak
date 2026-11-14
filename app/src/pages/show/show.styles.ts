import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.showBg, padding: t.spacing.lg, gap: t.spacing.lg },
    help: { color: t.colors.showText, opacity: 0.7, fontSize: t.font.body, textAlign: 'center' },
    center: { flex: 1, justifyContent: 'center' },
    text: {
      color: t.colors.showText,
      fontSize: Math.round(t.font.show * 1.2),
      lineHeight: Math.round(t.font.show * 1.5),
      fontWeight: '800',
      textAlign: 'center',
    },
  });
