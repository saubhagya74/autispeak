import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    title: { color: t.colors.text, fontSize: t.font.heading, fontWeight: '800', marginTop: t.spacing.sm },
  });
