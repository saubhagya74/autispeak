import { Text } from 'react-native';

import { useStyles } from '../../../core/theme';
import { createStyles } from './section-title.styles';

export function SectionTitle({ text }: { text: string }) {
  const styles = useStyles(createStyles);
  return (
    <Text style={styles.title} accessibilityRole="header">
      {text}
    </Text>
  );
}
