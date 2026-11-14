import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';

import type { AppNavigation } from '../../app/app.menu';
import { useDevPage } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { createLogger } from '../../core/logger';
import { usePreferences } from '../../core/preferences';
import { usePreferenceOptions } from '../../shared/use-preference-options';
import { useSpeak } from '../../shared/use-speak';

const log = createLogger('onboarding');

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
    log.info('onboarding finished', { atStep: STEPS[index] });
    update({ onboarded: true });
    navigation.reset({ index: 0, routes: [{ name: 'Board' }] });
  };

  const next = () => (index >= STEPS.length - 1 ? finish() : setIndex(index + 1));
  const back = () => setIndex(Math.max(0, index - 1));
  const tryVoice = () => speak(t('voiceSample'));

  // Preference values are changed with the app-wide `settings.set` action (or ui.press on the options).
  useDevPage('onboarding', {
    actions: {
      next: { description: 'Next step (finishes on the last step)', run: next },
      back: { run: back },
      skip: { description: 'Skip this step', run: next },
      finish: { description: 'Skip the rest and open the board', run: finish },
      tryVoice: { run: tryVoice },
    },
    getState: () => ({ step: STEPS[index], index, steps: STEPS, prefs }),
  });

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
    back,
    skip: next,
    finish,
    tryVoice: () => void tryVoice(),
  };
}
