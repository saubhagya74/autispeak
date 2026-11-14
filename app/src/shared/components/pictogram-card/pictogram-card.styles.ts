import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    card: {
      minHeight: t.touch,
      borderRadius: t.radius.lg,
      borderWidth: 2,
      padding: t.spacing.sm,
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: t.spacing.xs,
    },
    pressed: { opacity: 0.75 },
    imageBox: {
      backgroundColor: '#FFFFFF',
      borderRadius: t.radius.md,
      padding: t.spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
    },
    image: {},
    photo: { borderRadius: t.radius.sm },
    imagePlaceholder: { backgroundColor: t.colors.surfaceAlt, borderRadius: t.radius.sm },
    label: {
      color: t.colors.text,
      fontSize: t.font.label,
      fontWeight: '700',
      textAlign: 'center',
    },
    mark: {
      position: 'absolute',
      top: t.spacing.xs,
      right: t.spacing.xs,
      backgroundColor: t.colors.surface,
      borderRadius: t.radius.pill,
      borderWidth: 2,
      width: 28,
      height: 28,
      alignItems: 'center',
      justifyContent: 'center',
    },
    markText: { color: t.colors.text, fontSize: 16, lineHeight: 20 },
  });
