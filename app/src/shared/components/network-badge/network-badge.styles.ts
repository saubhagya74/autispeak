import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    badge: {
      alignSelf: 'flex-start',
      borderRadius: t.radius.pill,
      borderWidth: 1,
      paddingHorizontal: t.spacing.md,
      paddingVertical: t.spacing.xs,
      backgroundColor: t.colors.surface,
    },
    online: { borderColor: t.colors.success },
    offline: { borderColor: t.colors.warning, borderStyle: 'dashed' },
    text: { color: t.colors.text, fontSize: t.font.small, fontWeight: '600' },
  });
