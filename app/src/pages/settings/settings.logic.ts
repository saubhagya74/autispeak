import { useNavigation } from '@react-navigation/native';
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation } from '../../app/app.menu';
import { useDevPage } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { createLogger } from '../../core/logger';
import { usePreferences } from '../../core/preferences';
import { accountService } from '../../services/account.service';
import { ApiError, apiService } from '../../services/api.service';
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
  const [apiUrl, setApiUrlDraft] = useState(apiService.defaultBaseUrl);
  const [apiStatus, setApiStatus] = useState<string | null>(null);
  const [savingApi, setSavingApi] = useState(false);

  const setApiUrl = (value: string) => {
    setApiUrlDraft(value);
    setApiStatus(null);
  };

  useEffect(() => {
    void apiService.getBaseUrl().then(setApiUrlDraft).catch((error) => log.warn('backend address could not be loaded', error));
  }, []);

  const testApi = async () => {
    setApiStatus(t('devApiTesting'));
    try {
      const health = await apiService.health();
      setApiStatus(t('devApiOk', {
        ai: health.ai ? (health.model ?? t('devApiOn')) : t('devApiOff'),
        speech: health.speech ? t('devApiOn') : t('devApiOff'),
      }));
      return health;
    } catch (error) {
      log.warn('backend address test failed', error);
      setApiStatus(error instanceof ApiError && error.kind === 'bad' ? t('devApiInvalid') : t('devApiFailed'));
      return { ok: false };
    }
  };

  const saveApi = async (value = apiUrl) => {
    setSavingApi(true);
    try {
      const saved = await apiService.setBaseUrl(value);
      setApiUrlDraft(saved);
      return await testApi();
    } catch (error) {
      log.warn('backend address could not be saved', error);
      setApiStatus(error instanceof ApiError && error.kind === 'bad' ? t('devApiInvalid') : t('devApiFailed'));
      return { ok: false };
    } finally {
      setSavingApi(false);
    }
  };

  const resetApi = async () => {
    setSavingApi(true);
    try {
      setApiUrlDraft(await apiService.setBaseUrl(null));
      return await testApi();
    } catch (error) {
      log.warn('backend address could not be reset', error);
      setApiStatus(t('devApiFailed'));
      return { ok: false };
    } finally {
      setSavingApi(false);
    }
  };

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
      setApiUrl: { args: '{ url: string }', description: 'Saves and tests the backend address', run: (a) => saveApi(String(a.url ?? '')) },
      resetApiUrl: { run: resetApi },
    },
    getState: () => ({ prefs, deleting, apiUrl, apiStatus, savingApi }),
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
    apiUrl,
    setApiUrl,
    apiStatus,
    savingApi,
    saveApi: () => void saveApi(),
    resetApi: () => void resetApi(),
    deleteAll,
  };
}
