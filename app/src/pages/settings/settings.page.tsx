import { Text, TextInput } from 'react-native';

import { useStyles, useTheme } from '../../core/theme';
import { AppButton, Card, OptionGroup, Screen, ToggleRow } from '../../shared/components';
import { useSettingsLogic } from './settings.logic';
import { createStyles } from './settings.styles';

export function SettingsPage() {
  const vm = useSettingsLogic();
  const styles = useStyles(createStyles);
  const theme = useTheme();
  const { t, prefs, update, options } = vm;
  return (
    <Screen>
      <Card title={t('sectionCommunication')}>
        <OptionGroup devId="language" title={t('languageTitle')} options={options.language} value={prefs.language} onChange={(language) => update({ language })} />
        <OptionGroup devId="style" title={t('styleTitle')} options={options.style} value={prefs.style} onChange={(style) => update({ style })} />
        <OptionGroup devId="display" title={t('displayTitle')} options={options.display} value={prefs.displayMode} onChange={(displayMode) => update({ displayMode })} />
        <ToggleRow devId="ai-enabled" label={t('aiTitle')} hint={t('aiHint')} value={prefs.aiEnabled} onChange={(aiEnabled) => update({ aiEnabled })} />
      </Card>

      <Card title={t('sectionVoice')}>
        <OptionGroup devId="voice" title={t('voiceTitle')} options={options.voice} value={prefs.voice} onChange={(voice) => update({ voice })} />
        <Text style={styles.hint}>{t('voiceHint')}</Text>
        <OptionGroup devId="rate" title={t('rateTitle')} options={options.rate} value={prefs.speechRate} onChange={(speechRate) => update({ speechRate })} />
        <AppButton devId="try-voice" title={t('tryVoice')} icon="▶" variant="secondary" onPress={vm.tryVoice} />
      </Card>

      <Card title={t('sectionLook')}>
        <OptionGroup devId="text-size" title={t('textSizeTitle')} options={options.textScale} value={prefs.textScale} onChange={(textScale) => update({ textScale })} />
        <OptionGroup devId="theme" title={t('themeTitle')} options={options.theme} value={prefs.theme} onChange={(theme) => update({ theme })} />
        <ToggleRow devId="reduce-motion" label={t('reduceMotionTitle')} hint={t('reduceMotionHint')} value={prefs.reduceMotion} onChange={(reduceMotion) => update({ reduceMotion })} />
      </Card>

      <Card title={t('sectionGuardian')}>
        <AppButton devId="manage-guardian" title={t('manageGuardian')} icon="✉" variant="secondary" onPress={vm.openGuardian} />
      </Card>

      <Card title={t('sectionPrivacy')}>
        <ToggleRow devId="sync-phrases" label={t('syncTitle')} hint={t('syncHint')} value={prefs.syncPhrases} onChange={(syncPhrases) => update({ syncPhrases })} />
        <AppButton devId="open-about" title={t('openAbout')} icon="ⓘ" variant="secondary" onPress={vm.openAbout} />
        <AppButton devId="redo-onboarding" title={t('redoOnboarding')} icon="↺" variant="secondary" onPress={vm.redoOnboarding} />
        <AppButton devId="delete-all" title={t('deleteAll')} icon="✕" variant="danger" busy={vm.deleting} onPress={vm.deleteAll} />
      </Card>

      <Card title={t('sectionBackend')}>
        <Text style={styles.hint}>{t('devApiHint')}</Text>
        <TextInput
          testID="settings-api-input"
          value={vm.apiUrl}
          onChangeText={vm.setApiUrl}
          placeholder="https://api.example.com/api"
          placeholderTextColor={theme.colors.muted}
          accessibilityLabel={t('devApiUrl')}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          style={styles.input}
        />
        {vm.apiStatus ? <Text style={styles.status}>{vm.apiStatus}</Text> : null}
        <AppButton devId="settings-api-save" title={t('devApiSave')} icon="✓" busy={vm.savingApi} onPress={vm.saveApi} />
        <AppButton devId="settings-api-reset" title={t('devApiReset')} variant="quiet" disabled={vm.savingApi} onPress={vm.resetApi} />
      </Card>

      <Card title={t('sectionDeveloper')}>
        <Text style={styles.hint}>{t('developerHint')}</Text>
        <AppButton devId="open-developer" title={t('openDeveloper')} icon="⌘" variant="secondary" onPress={vm.openDeveloper} />
      </Card>
    </Screen>
  );
}
