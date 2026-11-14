import { Pressable, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { devTouched, useDevControl } from '../../../core/dev/dev-registry';
import { useT } from '../../../core/i18n';
import { useStyles } from '../../../core/theme';
import { speechService, useSpeaking } from '../../../services/speech.service';
import { createStyles } from './speaking-bar.styles';

/** Shown over every screen while anything is being spoken, so Stop is always one tap away. */
export function SpeakingBar() {
  const styles = useStyles(createStyles);
  const t = useT();
  const speaking = useSpeaking();
  const insets = useSafeAreaInsets();
  useDevControl(speaking ? 'speech-stop' : undefined, { kind: 'button', label: t('stop'), onPress: () => speechService.stop() });
  if (!speaking) return null;
  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom + 12 }]} accessibilityLiveRegion="polite">
      <Text style={styles.text}>{t('speaking')}</Text>
      <Pressable
        testID="speech-stop"
        accessibilityRole="button"
        accessibilityLabel={t('stop')}
        accessibilityHint={t('stopHint')}
        onPress={() => {
          devTouched('speech-stop');
          speechService.stop();
        }}
        style={({ pressed }) => [styles.stop, pressed && styles.pressed]}
      >
        <Text style={styles.stopText}>■ {t('stop')}</Text>
      </Pressable>
    </View>
  );
}
