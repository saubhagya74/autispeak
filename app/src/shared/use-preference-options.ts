import { useMemo } from 'react';

import { VOICES } from '../core/config';
import { useT } from '../core/i18n';
import type { DisplayMode, Language, MessageStyle, TextScale, ThemeName } from '../core/preferences';
import type { Option } from './components';

/** Option lists shared by onboarding and settings, so both always offer the same choices. */
export function usePreferenceOptions(language: Language) {
  const t = useT();
  return useMemo(
    () => ({
      language: [
        { value: 'en', label: 'English' },
        { value: 'ne', label: 'नेपाली' },
      ] as Option<Language>[],
      style: (['short', 'simple', 'detailed'] as const).map((value) => ({
        value,
        label: t(`style_${value}`),
        hint: t(`styleHint_${value}`),
      })) as Option<MessageStyle>[],
      display: (['speak', 'show'] as const).map((value) => ({ value, label: t(`display_${value}`) })) as Option<DisplayMode>[],
      rate: [
        { value: 0.7, label: t('rate_0_7') },
        { value: 0.85, label: t('rate_0_85') },
        { value: 1, label: t('rate_1') },
        { value: 1.2, label: t('rate_1_2') },
      ] as Option<number>[],
      textScale: [
        { value: 1, label: t('textSize_1') },
        { value: 1.25, label: t('textSize_1_25') },
        { value: 1.5, label: t('textSize_1_5') },
      ] as Option<TextScale>[],
      theme: (['calmLight', 'calmDark', 'highContrast'] as const).map((value) => ({ value, label: t(`theme_${value}`) })) as Option<ThemeName>[],
      voice: VOICES[language].map((voice) => ({ value: voice.id as string, label: voice.label })) as Option<string>[],
    }),
    [language, t],
  );
}
