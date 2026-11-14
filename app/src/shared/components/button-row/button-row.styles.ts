import { StyleSheet } from 'react-native';

import type { Theme } from '../../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: t.spacing.sm },
  });
