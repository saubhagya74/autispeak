import { Pressable, Text, View } from 'react-native';

import { devSlug, devTouched, useDevControl } from '../../../core/dev/dev-registry';
import { useT } from '../../../core/i18n';
import { useStyles } from '../../../core/theme';
import { createStyles } from './toggle-row.styles';

/** A whole-row switch with a written On/Off state (not colour alone). */
export function ToggleRow({
  label,
  hint,
  value,
  onChange,
  devId,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  /** Dev remote-control id (also the testID); defaults to a slug of the label. */
  devId?: string;
}) {
  const styles = useStyles(createStyles);
  const t = useT();
  const id = devId ?? devSlug(label);
  const toggle = () => onChange(!value);
  useDevControl(id, { kind: 'toggle', label, onPress: toggle, value });
  return (
    <Pressable
      testID={id}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityHint={hint}
      accessibilityState={{ checked: value }}
      onPress={() => {
        devTouched(id);
        toggle();
      }}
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
