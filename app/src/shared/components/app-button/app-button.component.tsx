import { ActivityIndicator, Pressable, Text, View } from 'react-native';

import { devSlug, devTouched, useDevControl } from '../../../core/dev/dev-registry';
import { useStyles, useTheme } from '../../../core/theme';
import { createStyles } from './app-button.styles';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'quiet';

export interface AppButtonProps {
  /** Always shown: buttons are never icon-only. */
  title: string;
  onPress: () => void;
  /** Optional monochrome glyph shown before the label. */
  icon?: string;
  variant?: ButtonVariant;
  disabled?: boolean;
  busy?: boolean;
  hint?: string;
  /** Spoken label when it should differ from the visible title. */
  accessibilityLabel?: string;
  compact?: boolean;
  grow?: boolean;
  /** Dev remote-control id (also the testID). Defaults to a slug of the title; pass one when the title is translated. */
  devId?: string;
}

export function AppButton(props: AppButtonProps) {
  const { title, onPress, icon, variant = 'primary', disabled, busy, hint, accessibilityLabel, compact, grow = true, devId } = props;
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const inactive = disabled || busy;
  const id = devId ?? devSlug(title);
  useDevControl(id, { kind: 'button', label: title, onPress, disabled: !!inactive });
  const labelStyle = [styles.label, styles[`${variant}Label`]];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={hint}
      accessibilityState={{ disabled: !!inactive, busy: !!busy }}
      testID={id}
      onPress={() => {
        devTouched(id);
        onPress();
      }}
      disabled={inactive}
      style={({ pressed }) => [
        styles.base,
        compact && styles.compact,
        grow && styles.grow,
        styles[variant],
        pressed && styles.pressed,
        inactive && styles.disabled,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={variant === 'primary' ? theme.colors.primaryText : theme.colors.text} />
      ) : (
        <View style={styles.content}>
          {icon ? (
            <Text style={labelStyle} importantForAccessibility="no" accessibilityElementsHidden>
              {icon}
            </Text>
          ) : null}
          <Text style={labelStyle}>{title}</Text>
        </View>
      )}
    </Pressable>
  );
}
