import { Image, Text, View } from 'react-native';

import { useStyles } from '../../core/theme';
import { pictogram } from '../../data/board';
import { AppButton, ButtonRow, OptionGroup, Screen, ToggleRow } from '../../shared/components';
import { useOnboardingLogic } from './onboarding.logic';
import { createStyles } from './onboarding.styles';

export function OnboardingPage() {
  const vm = useOnboardingLogic();
  const styles = useStyles(createStyles);
  const { t, prefs, update, options } = vm;

  return (
    <Screen>
      {vm.step === 'welcome' ? (
        <View style={styles.welcome}>
          <Image source={pictogram('calm')} style={styles.hero} resizeMode="contain" accessible={false} />
          <Text style={styles.title} accessibilityRole="header">
            {t('welcomeTitle')}
          </Text>
          <Text style={styles.tagline}>{t('tagline')}</Text>
          <Text style={styles.body}>{t('coreIdea')}</Text>
          <Text style={styles.body}>{t('welcomeBody')}</Text>
          <Text style={styles.body}>{t('welcomeGuardian')}</Text>
          <OptionGroup title={t('languageTitle')} options={options.language} value={prefs.language} onChange={(language) => update({ language })} />
          <AppButton title={t('start')} icon="▶" onPress={vm.next} />
          <AppButton title={t('skipForNow')} variant="secondary" onPress={vm.finish} />
        </View>
      ) : (
        <View style={styles.step}>
          <Text style={styles.stepLabel}>{vm.stepLabel}</Text>

          {vm.step === 'language' ? (
            <OptionGroup title={t('languageTitle')} options={options.language} value={prefs.language} onChange={(language) => update({ language })} />
          ) : null}

          {vm.step === 'style' ? (
            <OptionGroup title={t('styleTitle')} options={options.style} value={prefs.style} onChange={(style) => update({ style })} />
          ) : null}

          {vm.step === 'voice' ? (
            <>
              <OptionGroup title={t('displayTitle')} options={options.display} value={prefs.displayMode} onChange={(displayMode) => update({ displayMode })} />
              <OptionGroup title={t('rateTitle')} options={options.rate} value={prefs.speechRate} onChange={(speechRate) => update({ speechRate })} />
              <OptionGroup title={t('voiceTitle')} options={options.voice} value={prefs.voice} onChange={(voice) => update({ voice })} />
              <AppButton title={t('tryVoice')} icon="▶" variant="secondary" onPress={vm.tryVoice} />
            </>
          ) : null}

          {vm.step === 'look' ? (
            <>
              <Text style={styles.title} accessibilityRole="header">
                {t('lookTitle')}
              </Text>
              <OptionGroup title={t('textSizeTitle')} options={options.textScale} value={prefs.textScale} onChange={(textScale) => update({ textScale })} />
              <OptionGroup title={t('themeTitle')} options={options.theme} value={prefs.theme} onChange={(theme) => update({ theme })} />
              <ToggleRow label={t('reduceMotionTitle')} hint={t('reduceMotionHint')} value={prefs.reduceMotion} onChange={(reduceMotion) => update({ reduceMotion })} />
            </>
          ) : null}

          <ButtonRow>
            <AppButton title={t('back')} icon="◀" variant="secondary" onPress={vm.back} />
            <AppButton title={vm.isLast ? t('finish') : t('next')} icon={vm.isLast ? '✓' : '▶'} onPress={vm.next} />
          </ButtonRow>
          {vm.isLast ? null : <AppButton title={t('skipStep')} variant="quiet" onPress={vm.skip} />}
          <AppButton title={t('skipForNow')} variant="quiet" onPress={vm.finish} />
        </View>
      )}
    </Screen>
  );
}
