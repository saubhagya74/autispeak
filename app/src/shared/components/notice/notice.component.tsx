import { Text, View } from 'react-native';

import { useStyles } from '../../../core/theme';
import { createStyles } from './notice.styles';

export type NoticeTone = 'info' | 'success' | 'warning' | 'error';

/** Calm inline message. Never flashes and never disappears on a timer. */
export function Notice({ text, tone = 'info' }: { text?: string | null; tone?: NoticeTone }) {
  const styles = useStyles(createStyles);
  if (!text) return null;
  return (
    <View style={[styles.box, styles[tone]]} accessibilityRole="text" accessibilityLiveRegion="polite">
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}
