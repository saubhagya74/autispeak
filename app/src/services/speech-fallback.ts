export type SpeakResult = 'online' | 'device' | 'stopped';

export interface DeviceVoice {
  identifier: string;
  language: string;
  name: string;
}

export function findDeviceVoice(language: 'en' | 'ne', preferred: string, voices: DeviceVoice[]): string | undefined {
  const exact = voices.find((voice) => voice.identifier === preferred || voice.name === preferred);
  if (exact) return exact.identifier;
  const prefix = language === 'ne' ? 'ne' : 'en';
  return voices.find((voice) => voice.language.toLowerCase().startsWith(prefix))?.identifier;
}

export async function speakWithFallback(
  online: boolean,
  speakOnline: () => Promise<SpeakResult>,
  speakOnDevice: () => Promise<SpeakResult>,
  onOnlineError: (error: unknown) => void,
): Promise<SpeakResult> {
  if (online) {
    try {
      return await speakOnline();
    } catch (error) {
      onOnlineError(error);
    }
  }
  return speakOnDevice();
}
