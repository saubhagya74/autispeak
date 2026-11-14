import { Text, View } from 'react-native';

import { useStyles } from '../../../core/theme';
import { createStyles } from './badge.styles';

/** Small label such as "AI suggestion" / "Simple sentence". */
export function Badge({ text, tone = 'neutral' }: { text: string; tone?: 'neutral' | 'accent' }) {
  const styles = useStyles(createStyles);
  return (
    <View style={[styles.badge, tone === 'accent' && styles.accent]}>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}
