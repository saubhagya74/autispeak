import { Pressable, Text, View } from 'react-native';

import { devSlug, devTouched, useDevControl } from '../../../core/dev/dev-registry';
import { useStyles } from '../../../core/theme';
import { createStyles } from './option-group.styles';

export interface Option<T> {
  value: T;
  label: string;
  hint?: string;
}

function OptionButton<T extends string | number>({ option, selected, onChange, devId }: { option: Option<T>; selected: boolean; onChange: (value: T) => void; devId: string }) {
  const styles = useStyles(createStyles);
  const choose = () => onChange(option.value);
  useDevControl(devId, { kind: 'option', label: option.label, onPress: choose, value: selected });
  return (
    <Pressable
      testID={devId}
      accessibilityRole="radio"
      accessibilityLabel={option.hint ? `${option.label}. ${option.hint}` : option.label}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        devTouched(devId);
        choose();
      }}
      style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}
    >
      <Text style={[styles.dot, selected && styles.dotSelected]}>{selected ? '◉' : '○'}</Text>
      <View style={styles.texts}>
        <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
        {option.hint ? <Text style={styles.hint}>{option.hint}</Text> : null}
      </View>
    </Pressable>
  );
}

/** A set of large radio buttons (one choice). Dev ids: `<devId>-<option value>`. */
export function OptionGroup<T extends string | number>({
  title,
  options,
  value,
  onChange,
  devId,
}: {
  title?: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
  /** Dev remote-control prefix; defaults to a slug of the title. */
  devId?: string;
}) {
  const styles = useStyles(createStyles);
  const prefix = devId ?? devSlug(title ?? 'option');
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={title}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <View style={styles.options}>
        {options.map((option) => (
          <OptionButton
            key={String(option.value)}
            option={option}
            selected={option.value === value}
            onChange={onChange}
            devId={`${prefix}-${option.value}`}
          />
        ))}
      </View>
    </View>
  );
}
