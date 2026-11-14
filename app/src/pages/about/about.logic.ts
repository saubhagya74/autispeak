import { useNavigation } from '@react-navigation/native';
import Constants from 'expo-constants';
import { Linking } from 'react-native';

import type { AppNavigation } from '../../app/app.menu';
import { config } from '../../core/config';
import { useDevPage } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { createLogger } from '../../core/logger';

const log = createLogger('about');

function open(url: string) {
  Linking.openURL(url).catch((error) => log.warn('link not opened', { url, error }));
}

export function useAboutLogic() {
  const navigation = useNavigation<AppNavigation>();
  const t = useT();
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const openArasaac = () => open(config.arasaacUrl);
  const openLicense = () => open(config.arasaacLicenseUrl);
  const openDeveloper = () => navigation.navigate('Developer');

  useDevPage('about', {
    actions: { openArasaac: { run: openArasaac }, openLicense: { run: openLicense }, openDeveloper: { run: openDeveloper } },
    getState: () => ({ version }),
  });

  return {
    t,
    privacy: [t('privacy1'), t('privacy2'), t('privacy3'), t('privacy4'), t('privacy5')],
    version: t('version', { version }),
    openArasaac,
    openLicense,
    openDeveloper,
  };
}
