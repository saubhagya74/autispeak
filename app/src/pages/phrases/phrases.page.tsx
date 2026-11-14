import { Text, TextInput, View } from 'react-native';

import { useStyles, useTheme } from '../../core/theme';
import { AppButton, ButtonRow, Card, Notice, Screen } from '../../shared/components';
import { usePhrasesLogic } from './phrases.logic';
import { createStyles } from './phrases.styles';

export function PhrasesPage() {
  const vm = usePhrasesLogic();
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { t } = vm;
  return (
    <Screen>
      <Notice text={vm.status?.text} tone={vm.status?.tone} />
      <Card title={t('addPhrase')}>
        <TextInput
          testID="phrase-input"
          value={vm.draft}
          onChangeText={vm.setDraft}
          placeholder={t('addPhrasePlaceholder')}
          placeholderTextColor={theme.colors.muted}
          accessibilityLabel={t('addPhrase')}
          style={styles.input}
          maxLength={400}
          multiline
        />
        <AppButton devId="phrase-save" title={t('save')} icon="＋" onPress={vm.add} disabled={!vm.draft.trim()} />
      </Card>
      {vm.canSync ? <AppButton devId="phrases-sync" title={t('syncNow')} icon="↻" variant="secondary" busy={vm.syncing} onPress={vm.syncNow} /> : null}
      {vm.phrases.length === 0 ? <Text style={styles.muted}>{t('phrasesEmpty')}</Text> : null}
      {vm.phrases.map((phrase, index) => (
        <View key={phrase.id} style={styles.item}>
          <Text style={styles.text}>{phrase.text}</Text>
          <Text style={styles.meta}>{vm.syncLabel(phrase)}</Text>
          <ButtonRow>
            <AppButton devId={`phrase-speak-${index}`} title={t('speak')} icon="▶" compact hint={t('speakHint')} onPress={() => vm.speak(phrase)} />
            <AppButton devId={`phrase-show-${index}`} title={t('show')} icon="▣" variant="secondary" compact hint={t('showHint')} onPress={() => vm.show(phrase)} />
            <AppButton devId={`phrase-delete-${index}`} title={t('delete')} icon="✕" variant="secondary" compact onPress={() => vm.remove(phrase)} />
          </ButtonRow>
        </View>
      ))}
    </Screen>
  );
}
