import { Pressable, Text, View } from 'react-native';

import { useStyles } from '../../../core/theme';
import { createStyles } from './option-group.styles';

export interface Option<T> {
  value: T;
  label: string;
  hint?: string;
}

/** A set of large radio buttons (one choice). */
export function OptionGroup<T extends string | number>({
  title,
  options,
  value,
  onChange,
}: {
  title?: string;
  options: Option<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const styles = useStyles(createStyles);
  return (
    <View style={styles.group} accessibilityRole="radiogroup" accessibilityLabel={title}>
      {title ? <Text style={styles.title}>{title}</Text> : null}
      <View style={styles.options}>
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <Pressable
              key={String(option.value)}
              accessibilityRole="radio"
              accessibilityLabel={option.hint ? `${option.label}. ${option.hint}` : option.label}
              accessibilityState={{ checked: selected }}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [styles.option, selected && styles.selected, pressed && styles.pressed]}
            >
              <Text style={[styles.dot, selected && styles.dotSelected]}>{selected ? '◉' : '○'}</Text>
              <View style={styles.texts}>
                <Text style={[styles.label, selected && styles.labelSelected]}>{option.label}</Text>
                {option.hint ? <Text style={styles.hint}>{option.hint}</Text> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
