import { useCallback } from 'react';

import { VOICES } from '../core/config';
import { usePreferences } from '../core/preferences';
import { useIsOnline } from '../services/network.service';
import { speechService, type SpeakResult } from '../services/speech.service';

/** Speaks with the user's language, voice and speed. Only ever called from a button press. */
export function useSpeak(): (text: string) => Promise<SpeakResult> {
  const { prefs } = usePreferences();
  const online = useIsOnline();
  return useCallback(
    (text: string) => {
      const voices: readonly { id: string }[] = VOICES[prefs.language];
      const voice = voices.some((v) => v.id === prefs.voice) ? prefs.voice : voices[0].id;
      return speechService.speak(text, { language: prefs.language, voice, rate: prefs.speechRate, online });
    },
    [online, prefs.language, prefs.speechRate, prefs.voice],
  );
}
