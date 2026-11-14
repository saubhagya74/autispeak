import { Text, TextInput, View } from 'react-native';

import { useStyles, useTheme } from '../../core/theme';
import { AppButton, Card, Notice, Screen } from '../../shared/components';
import { useGuardianViewLogic } from './guardian-view.logic';
import { createStyles } from './guardian-view.styles';

export function GuardianViewPage() {
  const vm = useGuardianViewLogic();
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { t } = vm;
  return (
    <Screen>
      <Notice text={vm.status?.text} tone={vm.status?.tone} />
      <Card title={t('enterCode')}>
        <TextInput
          testID="guardian-code-input"
          value={vm.code}
          onChangeText={vm.setCode}
          placeholder={t('enterCodePlaceholder')}
          placeholderTextColor={theme.colors.muted}
          accessibilityLabel={t('enterCode')}
          autoCapitalize="characters"
          autoCorrect={false}
          style={styles.input}
          onSubmitEditing={vm.load}
        />
        <AppButton
          devId="guardian-load"
          title={vm.updates ? t('refresh') : t('viewUpdates')}
          icon={vm.updates ? '↻' : '▶'}
          busy={vm.busy}
          disabled={!vm.code}
          onPress={vm.load}
        />
      </Card>
      {vm.updates && vm.updates.length === 0 ? <Text style={styles.muted}>{t('noUpdates')}</Text> : null}
      {vm.updates?.map((update, index) => (
        <View key={`${update.createdAt}-${index}`} style={styles.item}>
          <Text style={styles.text}>{update.text}</Text>
          <Text style={styles.muted}>{vm.when(update)}</Text>
        </View>
      ))}
    </Screen>
  );
}
