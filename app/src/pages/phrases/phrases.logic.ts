import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation } from '../../app/app.menu';
import { useT } from '../../core/i18n';
import { usePreferences } from '../../core/preferences';
import { useIsOnline } from '../../services/network.service';
import { phrasesService, type Phrase } from '../../services/phrases.service';
import { fail, info, ok, type Status } from '../../shared/status';
import { useSpeak } from '../../shared/use-speak';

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

  const reload = useCallback(async () => setPhrases(await phrasesService.list()), []);

  const sync = useCallback(
    async (quiet: boolean) => {
      setSyncing(true);
      try {
        await phrasesService.sync();
        if (!quiet) setStatus(ok(t('synced')));
      } catch {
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

  const add = async () => {
    if (!draft.trim()) return;
    await phrasesService.add(draft, prefs.language);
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
          await phrasesService.remove(phrase);
          await reload();
          if (canSync) void sync(true);
        },
      },
    ]);
  };

  return {
    t,
    phrases,
    draft,
    setDraft,
    add: () => void add(),
    speak: (phrase: Phrase) => void speak(phrase.text),
    show: (phrase: Phrase) => navigation.navigate('Show', { text: phrase.text }),
    remove,
    canSync,
    syncing,
    syncNow: () => void sync(false),
    syncLabel: (phrase: Phrase) => (prefs.syncPhrases && phrase.synced ? t('backedUp') : t('onlyOnPhone')),
    status: status ?? (online ? null : info(t('offlineHint'))),
  };
}
