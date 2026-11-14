import type { ReactNode } from 'react';
import { View } from 'react-native';

import { useStyles } from '../../../core/theme';
import { createStyles } from './button-row.styles';

export function ButtonRow({ children }: { children: ReactNode }) {
  const styles = useStyles(createStyles);
  return <View style={styles.row}>{children}</View>;
}
