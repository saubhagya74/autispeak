import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { useCallback, useState } from 'react';
import { Alert } from 'react-native';

import type { AppNavigation } from '../../app/app.menu';
import { DevError, useDevPage } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { createLogger } from '../../core/logger';
import { guardianService } from '../../services/guardian.service';
import { useIsOnline } from '../../services/network.service';
import { fail, info, ok, type Status } from '../../shared/status';

const log = createLogger('guardian');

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
      void guardianService
        .localCode()
        .then((local) => active && setCode(local))
        .catch((error) => log.warn('local guardian code not read', error));
      if (online) {
        guardianService
          .refreshCode()
          .then((remote) => active && setCode(remote))
          .catch((error) => log.info('guardian code not refreshed', error));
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
    } catch (error) {
      log.warn('guardian code not created', { online, error });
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
          } catch (error) {
            log.warn('guardian code not revoked', { online, error });
            setStatus(fail(online ? t('somethingWrong') : t('needOnline')));
          } finally {
            setBusy(false);
          }
        },
      },
    ]);
  };

  const openGuardianView = () => navigation.navigate('GuardianView');

  useDevPage('guardian', {
    actions: {
      create: {
        description: 'Create a share code (needs internet)',
        run: () => {
          if (code) throw new DevError('A code already exists; revoke it first');
          return create();
        },
      },
      revoke: {
        description: 'Opens the confirm alert; answer with ui.alert',
        run: () => {
          if (!code) throw new DevError('No code to revoke');
          revoke();
        },
      },
      openView: { run: openGuardianView },
    },
    getState: () => ({ code, linked: !!code, busy, online, status }),
  });

  return {
    t,
    code,
    busy,
    online,
    create: () => void create(),
    revoke,
    openGuardianView,
    status: status ?? (online ? null : info(t('needOnline'))),
  };
}
