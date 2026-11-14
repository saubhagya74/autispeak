import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation } from '../../app/app.menu';
import { arg, DevError, useDevControl, useDevPage, type DevArgs } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { createLogger } from '../../core/logger';
import { usePreferences } from '../../core/preferences';
import { useIsOnline } from '../../services/network.service';
import { phrasesService, type Phrase } from '../../services/phrases.service';
import { fail, info, ok, type Status } from '../../shared/status';
import { useSpeak } from '../../shared/use-speak';

const log = createLogger('phrases');

export function usePhrasesLogic() {
  const navigation = useNavigation<AppNavigation>();
  const { prefs } = usePreferences();
  const t = useT();
  const online = useIsOnline();
  const speak = useSpeak();

  const [phrases, setPhrases] = useState<Phrase[]>([]);
  const [draft, setDraft] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const reload = useCallback(async () => {
    try {
      setPhrases(await phrasesService.list());
    } catch (error) {
      log.error('phrases not loaded', error);
    }
  }, []);

  const sync = useCallback(
    async (quiet: boolean) => {
      setSyncing(true);
      try {
        await phrasesService.sync();
        if (!quiet) setStatus(ok(t('synced')));
      } catch (error) {
        log.warn('phrase sync failed', { quiet, error });
        if (!quiet) setStatus(fail(t('somethingWrong')));
      } finally {
        setSyncing(false);
        await reload();
      }
    },
    [reload, t],
  );

  const canSync = online && prefs.syncPhrases;

  useFocusEffect(
    useCallback(() => {
      void reload();
      if (canSync) void sync(true);
    }, [canSync, reload, sync]),
  );

  const add = async (text = draft) => {
    if (!text.trim()) return;
    try {
      await phrasesService.add(text, prefs.language);
    } catch (error) {
      log.error('phrase not saved', error);
      setStatus(fail(t('saveFailed')));
      return;
    }
    setDraft('');
    setStatus(ok(t('phraseSaved')));
    await reload();
    if (canSync) void sync(true);
  };

  const remove = (phrase: Phrase) => {
    Alert.alert(t('deletePhraseTitle'), phrase.text, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await phrasesService.remove(phrase);
          } catch (error) {
            log.error('phrase not removed', error);
            setStatus(fail(t('somethingWrong')));
          }
          await reload();
          if (canSync) void sync(true);
        },
      },
    ]);
  };

  const show = (phrase: Phrase) => navigation.navigate('Show', { text: phrase.text });
  const pick = (a: DevArgs) => {
    const id = arg.optStr(a, 'id');
    const phrase = id ? phrases.find((p) => p.id === id) : phrases[arg.num(a, 'index', -1)];
    if (!phrase) throw new DevError(`No such phrase. Pass { id } or { index } (0..${phrases.length - 1})`);
    return phrase;
  };

  useDevControl('phrase-input', { kind: 'input', label: t('addPhrase'), onChangeText: setDraft, value: draft });
  useDevPage('phrases', {
    actions: {
      add: { args: '{ text?: string }', description: 'Save the draft (or the given text)', run: (a) => add(arg.optStr(a, 'text') ?? draft) },
      setDraft: { args: '{ text: string }', run: (a) => setDraft(arg.str(a, 'text')) },
      speak: { args: '{ id?: string, index?: number }', run: (a) => speak(pick(a).text) },
      show: { args: '{ id?: string, index?: number }', run: (a) => show(pick(a)) },
      remove: { args: '{ id?: string, index?: number }', description: 'Opens the confirm alert; answer with ui.alert', run: (a) => remove(pick(a)) },
      sync: {
        run: async () => {
          if (!canSync) throw new DevError('Sync is off or the phone is offline');
          await sync(false);
        },
      },
    },
    getState: () => ({
      draft,
      phrases: phrases.map(({ id, text, language, synced }) => ({ id, text, language, synced })),
      canSync,
      syncing,
      online,
      status,
    }),
  });

  return {
    t,
    phrases,
    draft,
    setDraft,
    add: () => void add(),
    speak: (phrase: Phrase) => void speak(phrase.text),
    show,
    remove,
    canSync,
    syncing,
    syncNow: () => void sync(false),
    syncLabel: (phrase: Phrase) => (prefs.syncPhrases && phrase.synced ? t('backedUp') : t('onlyOnPhone')),
    status: status ?? (online ? null : info(t('offlineHint'))),
  };
}
