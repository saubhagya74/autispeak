import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';

import type { AppNavigation } from '../../app/app.menu';
import { useT } from '../../core/i18n';
import { usePreferences } from '../../core/preferences';
import { usePreferenceOptions } from '../../shared/use-preference-options';
import { useSpeak } from '../../shared/use-speak';

export type OnboardingStep = 'welcome' | 'language' | 'style' | 'voice' | 'look';

const STEPS: OnboardingStep[] = ['welcome', 'language', 'style', 'voice', 'look'];

/** Optional preference setup. Not a quiz: every step can be skipped and changed later. */
export function useOnboardingLogic() {
  const navigation = useNavigation<AppNavigation>();
  const { prefs, update } = usePreferences();
  const t = useT();
  const speak = useSpeak();
  const options = usePreferenceOptions(prefs.language);
  const [index, setIndex] = useState(0);

  const finish = () => {
    update({ onboarded: true });
    navigation.reset({ index: 0, routes: [{ name: 'Board' }] });
  };

  const next = () => (index >= STEPS.length - 1 ? finish() : setIndex(index + 1));

  return {
    t,
    prefs,
    update,
    options,
    step: STEPS[index],
    stepLabel: t('stepOf', { n: index, total: STEPS.length - 1 }),
    isFirst: index === 0,
    isLast: index === STEPS.length - 1,
    next,
    back: () => setIndex(Math.max(0, index - 1)),
    skip: next,
    finish,
    tryVoice: () => void speak(t('voiceSample')),
  };
}
