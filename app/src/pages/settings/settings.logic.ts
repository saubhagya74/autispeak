import { useNavigation } from '@react-navigation/native';
import { useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation } from '../../app/app.menu';
import { useT } from '../../core/i18n';
import { usePreferences } from '../../core/preferences';
import { accountService } from '../../services/account.service';
import { usePreferenceOptions } from '../../shared/use-preference-options';
import { useSpeak } from '../../shared/use-speak';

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
          const { serverDeleted } = await accountService.deleteEverything();
          const message = serverDeleted ? t('deletedAll') : t('deletedLocalOnly');
          reset();
          setDeleting(false);
          Alert.alert(message);
          navigation.reset({ index: 0, routes: [{ name: 'Onboarding' }] });
        },
      },
    ]);
  };

  return {
    t,
    prefs,
    update,
    options,
    tryVoice: () => void speak(t('voiceSample')),
    openGuardian: () => navigation.navigate('Guardian'),
    openAbout: () => navigation.navigate('About'),
    redoOnboarding: () => navigation.navigate('Onboarding'),
    deleting,
    deleteAll,
  };
}
