import { Pressable, Text, View } from 'react-native';

import { useT } from '../../../core/i18n';
import { useStyles } from '../../../core/theme';
import { createStyles } from './toggle-row.styles';

/** A whole-row switch with a written On/Off state (not colour alone). */
export function ToggleRow({ label, hint, value, onChange }: { label: string; hint?: string; value: boolean; onChange: (value: boolean) => void }) {
  const styles = useStyles(createStyles);
  const t = useT();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => onChange(!value)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.texts}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
      <View style={[styles.pill, value ? styles.pillOn : styles.pillOff]}>
        <Text style={[styles.pillText, value && styles.pillTextOn]}>{value ? t('on') : t('off')}</Text>
      </View>
    </Pressable>
  );
}
