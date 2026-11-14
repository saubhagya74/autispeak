import { ActivityIndicator, Text, TextInput, View } from 'react-native';

import { useStyles, useTheme } from '../../core/theme';
import { AppButton, Badge, ButtonRow, Card, Notice, Screen } from '../../shared/components';
import { useReviewLogic } from './review.logic';
import { createStyles } from './review.styles';

export function ReviewPage() {
  const vm = useReviewLogic();
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { t } = vm;

  return (
    <Screen>
      <View style={styles.chipsBox}>
        <Text style={styles.label}>{t('yourSelections')}</Text>
        <View style={styles.chips}>
          {(vm.phase === 'final' ? vm.labels : vm.aiSelections).map((label, index) => (
            <View key={`${label}-${index}`} style={styles.chip}>
              <Text style={styles.chipText}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      {vm.editing ? (
        <Card title={t('editLabel')}>
          <TextInput
            value={vm.draft}
            onChangeText={vm.setDraft}
            placeholder={t('editPlaceholder')}
            placeholderTextColor={theme.colors.muted}
            accessibilityLabel={t('editLabel')}
            style={styles.input}
            multiline
            autoFocus
            maxLength={400}
          />
          <ButtonRow>
            <AppButton title={t('finishEdit')} icon="✓" onPress={vm.finishEdit} disabled={!vm.draft.trim()} />
            <AppButton title={t('cancel')} variant="secondary" onPress={vm.cancelEdit} />
          </ButtonRow>
        </Card>
      ) : null}

      {vm.phase === 'loading' ? (
        <View style={styles.loading} accessibilityLiveRegion="polite">
          <ActivityIndicator color={theme.colors.primary} />
          <Text style={styles.muted}>{t('thinking')}</Text>
        </View>
      ) : null}

      {vm.phase === 'choose' && !vm.editing ? (
        <>
          <Text style={styles.muted}>{t('chooseHint')}</Text>
          <Notice text={vm.aiNote} tone="info" />
          {vm.canRetry ? <AppButton title={t('tryAgain')} icon="↻" variant="secondary" onPress={vm.retry} /> : null}

          {vm.clarification ? (
            <Card title={t('clarifyTitle')}>
              <Text style={styles.body}>{vm.clarification}</Text>
              <AppButton title={t('clarifyAdjust')} icon="◀" variant="secondary" onPress={vm.adjustSelections} />
            </Card>
          ) : null}

          {vm.hasAi ? (
            <Card>
              <Badge text={vm.aiBadge} tone="accent" />
              <Text style={styles.sentence}>{vm.aiText}</Text>
              <ButtonRow>
                <AppButton title={t('accept')} icon="✓" hint={t('acceptHint')} onPress={vm.accept} />
                <AppButton title={t('edit')} icon="✎" variant="secondary" onPress={() => vm.startEdit(vm.aiText)} />
              </ButtonRow>
              {vm.alternative ? (
                <View style={styles.alternative}>
                  <Text style={styles.label}>{t('alternativeLabel')}</Text>
                  <Text style={styles.altSentence}>{vm.alternative}</Text>
                  <AppButton title={t('useAlternative')} icon="⇄" variant="secondary" onPress={vm.useAlternative} />
                </View>
              ) : null}
              <AppButton title={t('reject')} icon="✕" variant="secondary" hint={t('rejectHint')} onPress={vm.reject} />
              {vm.quota ? <Text style={styles.small}>{vm.quota}</Text> : null}
            </Card>
          ) : null}

          <Card>
            <Badge text={t('simpleSentence')} />
            <Text style={styles.sentence}>{vm.simple}</Text>
            <ButtonRow>
              <AppButton title={t('useSimple')} icon="✓" variant={vm.hasAi ? 'secondary' : 'primary'} hint={t('acceptHint')} onPress={vm.useSimple} />
              <AppButton title={t('edit')} icon="✎" variant="secondary" onPress={() => vm.startEdit(vm.simple)} />
            </ButtonRow>
          </Card>
        </>
      ) : null}

      {vm.phase === 'final' && !vm.editing ? (
        <>
          <Card title={t('finalMessage')}>
            <Text style={styles.final} accessibilityRole="text">
              {vm.finalText}
            </Text>
          </Card>
          <ButtonRow>
            {vm.displayMode === 'show' ? (
              <>
                <AppButton title={t('show')} icon="▣" hint={t('showHint')} onPress={vm.show} />
                <AppButton title={t('speak')} icon="▶" variant="secondary" hint={t('speakHint')} onPress={vm.speak} />
              </>
            ) : (
              <>
                <AppButton title={t('speak')} icon="▶" hint={t('speakHint')} onPress={vm.speak} />
                <AppButton title={t('show')} icon="▣" variant="secondary" hint={t('showHint')} onPress={vm.show} />
              </>
            )}
          </ButtonRow>
          <ButtonRow>
            <AppButton title={t('savePhrase')} icon="☆" variant="secondary" onPress={vm.save} />
            <AppButton title={t('edit')} icon="✎" variant="secondary" onPress={() => vm.startEdit(vm.finalText)} />
          </ButtonRow>
          {vm.canSendGuardian ? (
            <AppButton title={t('sendGuardian')} icon="✉" variant="secondary" busy={vm.sending} onPress={vm.sendToGuardian} />
          ) : null}
          <Notice text={vm.status?.text} tone={vm.status?.tone} />
          <ButtonRow>
            <AppButton title={t('back')} icon="◀" variant="secondary" onPress={vm.backToChoices} />
            <AppButton title={t('startOver')} icon="↺" variant="secondary" onPress={vm.startOver} />
          </ButtonRow>
        </>
      ) : null}
    </Screen>
  );
}
