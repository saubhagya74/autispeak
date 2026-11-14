import Constants from 'expo-constants';
import { Linking } from 'react-native';

import { config } from '../../core/config';
import { useT } from '../../core/i18n';

export function useAboutLogic() {
  const t = useT();
  return {
    t,
    privacy: [t('privacy1'), t('privacy2'), t('privacy3'), t('privacy4'), t('privacy5')],
    version: t('version', { version: Constants.expoConfig?.version ?? '1.0.0' }),
    openArasaac: () => void Linking.openURL(config.arasaacUrl),
    openLicense: () => void Linking.openURL(config.arasaacLicenseUrl),
  };
}
