import { createLogger } from '../core/logger';
import { DEFAULT_PREFERENCES, type Preferences } from '../core/preferences';
import { apiService, type Profile } from './api.service';
import { databaseService } from './database.service';

const log = createLogger('preferences');
const KEY = 'preferences';
const PUSH_DELAY_MS = 1500;
let pushTimer: ReturnType<typeof setTimeout> | null = null;

function toProfile(prefs: Preferences): Profile {
  const { style, language, speechRate, voice, displayMode, textScale, theme, reduceMotion, aiEnabled } = prefs;
  return { style, language, speechRate, voice, displayMode, textScale, theme, reduceMotion, aiEnabled };
}

/** Preferences live on the device; the backend copy is a best-effort mirror. */
export const preferencesService = {
  async load(): Promise<Preferences> {
    const stored = await databaseService.getValue<Partial<Preferences>>(KEY);
    return { ...DEFAULT_PREFERENCES, ...(stored ?? {}) };
  },

  async save(prefs: Preferences) {
    await databaseService.setValue(KEY, prefs);
  },

  /** Saves locally now and mirrors to the backend after a short pause (debounced). */
  persist(prefs: Preferences) {
    void preferencesService.save(prefs);
    preferencesService.cancelPush();
    pushTimer = setTimeout(() => void preferencesService.push(prefs), PUSH_DELAY_MS);
  },

  cancelPush() {
    if (pushTimer) clearTimeout(pushTimer);
    pushTimer = null;
  },

  async push(prefs: Preferences) {
    try {
      await apiService.putProfile(toProfile(prefs));
    } catch (error) {
      log.debug('profile not synced', String(error));
    }
  },
};
