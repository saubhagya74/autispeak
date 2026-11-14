import type { ReactNode } from 'react';
import { Text, View } from 'react-native';

import { useStyles } from '../../../core/theme';
import { createStyles } from './card.styles';

export function Card({ title, subtitle, children }: { title?: string; subtitle?: string; children?: ReactNode }) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.card}>
      {title ? (
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      {children}
    </View>
  );
}
