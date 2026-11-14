import { StyleSheet } from 'react-native';

import type { Theme } from '../../core/theme';

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    hint: { color: t.colors.muted, fontSize: t.font.small },
  });
