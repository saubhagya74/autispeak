/** App-wide constants. The backend is optional: everything essential works offline. */
export const config = {
  apiBaseUrl: 'https://autispeak-np.centralindia.cloudapp.azure.com/api',
  requestTimeoutMs: 8000,
  /** TTS audio can take a little longer to synthesise than a JSON call. */
  ttsTimeoutMs: 12000,
  maxSelections: 12,
  maxSelectionLength: 40,
  maxTtsLength: 400,
  arasaacUrl: 'https://arasaac.org',
  arasaacLicenseUrl: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
};

export const VOICES = {
  en: [
    { id: 'en-US-AvaNeural', label: 'Ava (US)' },
    { id: 'en-US-AndrewNeural', label: 'Andrew (US)' },
    { id: 'en-IN-NeerjaNeural', label: 'Neerja (India)' },
    { id: 'en-IN-PrabhatNeural', label: 'Prabhat (India)' },
  ],
  ne: [
    { id: 'ne-NP-HemkalaNeural', label: 'हेमकला (Hemkala)' },
    { id: 'ne-NP-SagarNeural', label: 'सागर (Sagar)' },
  ],
} as const;
