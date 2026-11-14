import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation } from '../../app/app.menu';
import { useDevPage } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { createLogger } from '../../core/logger';
import { usePreferences } from '../../core/preferences';
import { accountService } from '../../services/account.service';
import { usePreferenceOptions } from '../../shared/use-preference-options';
import { useSpeak } from '../../shared/use-speak';

const log = createLogger('settings');

export function useSettingsLogic() {
  const navigation = useNavigation<AppNavigation>();
  const { prefs, update, reset } = usePreferences();
  const t = useT();
  const speak = useSpeak();
  const options = usePreferenceOptions(prefs.language);
  const [deleting, setDeleting] = useState(false);

  const deleteAll = () => {
    Alert.alert(t('deleteAllTitle'), t('deleteAllBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('delete'),
        style: 'destructive',
        onPress: async () => {
          setDeleting(true);
          try {
            const { serverDeleted } = await accountService.deleteEverything();
            const message = serverDeleted ? t('deletedAll') : t('deletedLocalOnly');
            reset();
            Alert.alert(message);
            navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
          } catch (error) {
            log.error('delete everything failed', error);
            Alert.alert(t('somethingWrong'));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  };

  const openGuardian = () => navigation.navigate('Guardian');
  const openAbout = () => navigation.navigate('About');
  const openDeveloper = () => navigation.navigate('Developer');
  const redoOnboarding = () => navigation.navigate('Onboarding');

  // Preference values are changed with the app-wide `settings.set` action.
  useDevPage('settings', {
    actions: {
      tryVoice: { run: () => speak(t('voiceSample')) },
      openGuardian: { run: openGuardian },
      openAbout: { run: openAbout },
      openDeveloper: { run: openDeveloper },
      redoOnboarding: { run: redoOnboarding },
      deleteAll: { description: 'Opens the confirm alert; answer with ui.alert. Wipes all data!', run: deleteAll },
    },
    getState: () => ({ prefs, deleting }),
  });

  return {
    t,
    prefs,
    update,
    options,
    tryVoice: () => void speak(t('voiceSample')),
    openGuardian,
    openAbout,
    openDeveloper,
    redoOnboarding,
    deleting,
    deleteAll,
  };
}
