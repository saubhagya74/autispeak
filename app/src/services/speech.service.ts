import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Speech from 'expo-speech';
import { useSyncExternalStore } from 'react';

import { config } from '../core/config';
import { createLogger } from '../core/logger';
import type { Language } from '../core/preferences';
import { apiService } from './api.service';
import { findDeviceVoice, speakWithFallback, type SpeakResult } from './speech-fallback';

export type { SpeakResult } from './speech-fallback';

const log = createLogger('speech');

export interface SpeakOptions {
  language: Language;
  voice: string;
  rate: number;
  /** When false the online voice is skipped and the phone voice is used straight away. */
  online: boolean;
}

let speaking = false;
let player: AudioPlayer | null = null;
let generation = 0;
let audioModeSet = false;
const listeners = new Set<() => void>();

function setSpeaking(value: boolean) {
  if (speaking === value) return;
  speaking = value;
  listeners.forEach((listener) => listener());
}

function releasePlayer() {
  if (!player) return;
  try {
    player.pause();
    player.remove();
  } catch {
    // Player already released.
  }
  player = null;
}

function deviceLanguage(language: Language) {
  return language === 'ne' ? 'ne-NP' : 'en-US';
}

async function speakOnDevice(text: string, options: SpeakOptions, id: number): Promise<SpeakResult> {
  let voice: string | undefined;
  try {
    const availableVoices = await Speech.getAvailableVoicesAsync();
    voice = findDeviceVoice(options.language, options.voice, availableVoices);
  } catch (error) {
    log.warn('device voices could not be listed; using system default', { id, error });
  }
  log.info('speaking with device voice', { id, length: text.length, language: options.language });
  return new Promise((resolve) => {
    const done = () => {
      if (id === generation) setSpeaking(false);
      resolve('device');
    };
    Speech.speak(text, {
      language: deviceLanguage(options.language),
      ...(voice ? { voice } : {}),
      rate: options.rate,
      onDone: done,
      onStopped: done,
      onError: (error) => {
        log.warn('device voice failed', { id, error });
        done();
      },
    });
  });
}

async function speakOnline(text: string, options: SpeakOptions, id: number): Promise<boolean> {
  const bytes = await apiService.tts({ text, language: options.language, voice: options.voice, rate: options.rate });
  if (id !== generation) return true;
  const file = new File(Paths.cache, `tts-${id}.mp3`);
  if (file.exists) file.delete();
  file.create();
  file.write(new Uint8Array(bytes));
  if (!audioModeSet) {
    await setAudioModeAsync({ playsInSilentMode: true });
    audioModeSet = true;
  }
  if (id !== generation) return true;
  releasePlayer();
  const current = createAudioPlayer({ uri: file.uri });
  player = current;
  current.addListener('playbackStatusUpdate', (status) => {
    if (status.didJustFinish && id === generation) {
      setSpeaking(false);
      releasePlayer();
      if (file.exists) file.delete();
    }
  });
  current.play();
  log.info('playing online voice', { id, bytes: bytes.byteLength, voice: options.voice });
  return true;
}

/**
 * Speaks only when the user asks (never automatically). Tries the online neural voice first,
 * then falls back to the phone's own text-to-speech, which works offline.
 */
export const speechService = {
  async speak(text: string, options: SpeakOptions): Promise<SpeakResult> {
    const clean = text.trim().slice(0, config.maxTtsLength);
    if (!clean) return 'stopped';
    this.stop();
    const id = ++generation;
    log.debug('speak requested', { id, length: clean.length, truncated: clean.length < text.trim().length, online: options.online });
    setSpeaking(true);
    return speakWithFallback(
      options.online,
      async () => {
        await speakOnline(clean, options, id);
        return id === generation ? 'online' : 'stopped';
      },
      () => (id === generation ? speakOnDevice(clean, options, id) : Promise.resolve('stopped')),
      (error) => log.info('online voice unavailable, using device voice', { id, error }),
    );
  },

  stop() {
    if (speaking) log.info('speech stopped', { generation });
    generation++;
    releasePlayer();
    void Speech.stop();
    setSpeaking(false);
  },

  isSpeaking: () => speaking,

  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** Re-renders when speech starts or stops; used for the always-visible Stop button. */
export function useSpeaking(): boolean {
  return useSyncExternalStore(speechService.subscribe, speechService.isSpeaking, speechService.isSpeaking);
}
