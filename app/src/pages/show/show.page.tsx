import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useStyles } from '../../core/theme';
import { AppButton, ButtonRow } from '../../shared/components';
import { useShowLogic } from './show.logic';
import { createStyles } from './show.styles';

/** Show mode: the message as huge, high-contrast text to hold up to someone. */
export function ShowPage() {
  const vm = useShowLogic();
  const styles = useStyles(createStyles);
  return (
    <SafeAreaView style={styles.safe}>
      <Text style={styles.help}>{vm.t('showHelp')}</Text>
      <View style={styles.center}>
        <Text style={styles.text} adjustsFontSizeToFit minimumFontScale={0.4} accessibilityRole="text">
          {vm.text}
        </Text>
      </View>
      <ButtonRow>
        <AppButton devId="show-speak" title={vm.t('speakIt')} icon="▶" variant="secondary" hint={vm.t('speakHint')} onPress={vm.speak} />
        <AppButton devId="show-close" title={vm.t('close')} icon="✕" onPress={vm.close} />
      </ButtonRow>
    </SafeAreaView>
  );
}
