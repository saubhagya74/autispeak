import { Text } from 'react-native';

import { useStyles } from '../../core/theme';
import { AppButton, Card, OptionGroup, Screen, ToggleRow } from '../../shared/components';
import { useSettingsLogic } from './settings.logic';
import { createStyles } from './settings.styles';

export function SettingsPage() {
  const vm = useSettingsLogic();
  const styles = useStyles(createStyles);
  const { t, prefs, update, options } = vm;
  return (
    <Screen>
      <Card title={t('sectionCommunication')}>
        <OptionGroup title={t('languageTitle')} options={options.language} value={prefs.language} onChange={(language) => update({ language })} />
        <OptionGroup title={t('styleTitle')} options={options.style} value={prefs.style} onChange={(style) => update({ style })} />
        <OptionGroup title={t('displayTitle')} options={options.display} value={prefs.displayMode} onChange={(displayMode) => update({ displayMode })} />
        <ToggleRow label={t('aiTitle')} hint={t('aiHint')} value={prefs.aiEnabled} onChange={(aiEnabled) => update({ aiEnabled })} />
      </Card>

      <Card title={t('sectionVoice')}>
        <OptionGroup title={t('voiceTitle')} options={options.voice} value={prefs.voice} onChange={(voice) => update({ voice })} />
        <Text style={styles.hint}>{t('voiceHint')}</Text>
        <OptionGroup title={t('rateTitle')} options={options.rate} value={prefs.speechRate} onChange={(speechRate) => update({ speechRate })} />
        <AppButton title={t('tryVoice')} icon="▶" variant="secondary" onPress={vm.tryVoice} />
      </Card>

      <Card title={t('sectionLook')}>
        <OptionGroup title={t('textSizeTitle')} options={options.textScale} value={prefs.textScale} onChange={(textScale) => update({ textScale })} />
        <OptionGroup title={t('themeTitle')} options={options.theme} value={prefs.theme} onChange={(theme) => update({ theme })} />
        <ToggleRow label={t('reduceMotionTitle')} hint={t('reduceMotionHint')} value={prefs.reduceMotion} onChange={(reduceMotion) => update({ reduceMotion })} />
      </Card>

      <Card title={t('sectionGuardian')}>
        <AppButton title={t('manageGuardian')} icon="✉" variant="secondary" onPress={vm.openGuardian} />
      </Card>

      <Card title={t('sectionPrivacy')}>
        <ToggleRow label={t('syncTitle')} hint={t('syncHint')} value={prefs.syncPhrases} onChange={(syncPhrases) => update({ syncPhrases })} />
        <AppButton title={t('openAbout')} icon="ⓘ" variant="secondary" onPress={vm.openAbout} />
        <AppButton title={t('redoOnboarding')} icon="↺" variant="secondary" onPress={vm.redoOnboarding} />
        <AppButton title={t('deleteAll')} icon="✕" variant="danger" busy={vm.deleting} onPress={vm.deleteAll} />
      </Card>
    </Screen>
  );
}
