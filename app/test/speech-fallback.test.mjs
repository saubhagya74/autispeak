import assert from 'node:assert/strict';
import { test } from 'node:test';

import { findDeviceVoice, speakWithFallback } from '../src/services/speech-fallback.ts';

test('a failed online TTS request falls back to the phone voice', async () => {
  const calls = [];
  const result = await speakWithFallback(
    true,
    async () => {
      calls.push('online');
      throw new Error('server TTS is disabled');
    },
    async () => {
      calls.push('device');
      return 'device';
    },
    () => calls.push('online-error'),
  );

  assert.equal(result, 'device');
  assert.deepEqual(calls, ['online', 'online-error', 'device']);
});

test('offline speech skips the server and speaks on the phone', async () => {
  const calls = [];
  const result = await speakWithFallback(
    false,
    async () => {
      calls.push('online');
      return 'online';
    },
    async () => {
      calls.push('device');
      return 'device';
    },
    () => calls.push('online-error'),
  );

  assert.equal(result, 'device');
  assert.deepEqual(calls, ['device']);
});

test('an available device voice is selected by identifier or language', () => {
  const voices = [
    { identifier: 'en-US-device', language: 'en-US', name: 'English' },
    { identifier: 'ne-NP-device', language: 'ne-NP', name: 'Nepali' },
  ];

  assert.equal(findDeviceVoice('en', 'en-US-device', voices), 'en-US-device');
  assert.equal(findDeviceVoice('ne', 'azure-neural-id', voices), 'ne-NP-device');
  assert.equal(findDeviceVoice('en', 'nova', []), undefined);
});
