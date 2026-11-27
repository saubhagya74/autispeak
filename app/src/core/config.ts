/**
 * Default backend address, baked in at build time from EXPO_PUBLIC_API_BASE_URL.
 * 10.0.2.2 is the Android emulator's alias for the computer running `docker compose up`.
 * It can be changed at runtime in Settings → Developer tools → Backend address.
 */
export const DEFAULT_API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://10.0.2.2:3000/api').replace(/\/$/, '');

/** App-wide constants. The backend is optional: everything essential works offline. */
export const config = {
  requestTimeoutMs: 8000,
  /** TTS audio can take a little longer to synthesise than a JSON call. */
  ttsTimeoutMs: 12000,
  maxSelections: 12,
  maxSelectionLength: 40,
  maxTtsLength: 400,
  arasaacUrl: 'https://arasaac.org',
  arasaacLicenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
};

/** Server voices (OpenAI speech). Every voice speaks both languages. */
export const VOICES = {
  en: [
    { id: 'nova', label: 'Nova (calm)' },
    { id: 'shimmer', label: 'Shimmer (soft)' },
    { id: 'alloy', label: 'Alloy (neutral)' },
    { id: 'echo', label: 'Echo (male)' },
    { id: 'onyx', label: 'Onyx (deep)' },
  ],
  ne: [
    { id: 'nova', label: 'नोभा (Nova)' },
    { id: 'shimmer', label: 'शिमर (Shimmer)' },
    { id: 'alloy', label: 'एलोय (Alloy)' },
    { id: 'echo', label: 'इको (Echo)' },
    { id: 'onyx', label: 'ओनिक्स (Onyx)' },
  ],
} as const;
