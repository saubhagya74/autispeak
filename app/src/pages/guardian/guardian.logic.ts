import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation } from '../../app/app.menu';
import { useT } from '../../core/i18n';
import { guardianService } from '../../services/guardian.service';
import { useIsOnline } from '../../services/network.service';
import { fail, info, ok, type Status } from '../../shared/status';

export function useGuardianLogic() {
  const navigation = useNavigation<AppNavigation>();
  const t = useT();
  const online = useIsOnline();
  const [code, setCode] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void guardianService.localCode().then((local) => active && setCode(local));
      if (online) {
        guardianService
          .refreshCode()
          .then((remote) => active && setCode(remote))
          .catch(() => undefined);
      }
      return () => {
        active = false;
      };
    }, [online]),
  );

  const create = async () => {
    setBusy(true);
    setStatus(null);
    try {
      setCode(await guardianService.createCode());
    } catch {
      setStatus(fail(online ? t('somethingWrong') : t('needOnline')));
    } finally {
      setBusy(false);
    }
  };

  const revoke = () => {
    Alert.alert(t('revokeTitle'), t('revokeBody'), [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('revoke'),
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await guardianService.revoke();
            setCode(null);
            setStatus(ok(t('revoked')));
          } catch {
            setStatus(fail(online ? t('somethingWrong') : t('needOnline')));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  return {
    t,
    code,
    busy,
    online,
    create: () => void create(),
    revoke,
    openGuardianView: () => navigation.navigate('GuardianView'),
    status: status ?? (online ? null : info(t('needOnline'))),
  };
}
