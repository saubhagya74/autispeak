import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    hint: { color: t.colors.muted, fontSize: t.font.small },
    input: { color: t.colors.text, backgroundColor: t.colors.surface, borderColor: t.colors.border, borderWidth: 2, borderRadius: t.radius.md, fontSize: t.font.body, minHeight: t.touch, paddingHorizontal: t.spacing.md },
    status: { color: t.colors.text, fontSize: t.font.small },
  });
