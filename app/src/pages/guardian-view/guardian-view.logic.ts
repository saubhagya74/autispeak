import { useState } from 'react';

import { formatDate } from '../../core/format';
import { arg, useDevControl, useDevPage } from '../../core/dev/dev-registry';
import { useT } from '../../core/i18n';
import { createLogger } from '../../core/logger';
import { ApiError, type GuardianUpdate } from '../../services/api.service';
import { guardianService } from '../../services/guardian.service';
import { useIsOnline } from '../../services/network.service';
import { fail, info, type Status } from '../../shared/status';

const log = createLogger('guardian-view');

const cleanCode = (value: string) => value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

/** For a guardian: enter the share code and read the messages the person chose to send. */
export function useGuardianViewLogic() {
  const t = useT();
  const online = useIsOnline();
  const [code, setCode] = useState('');
  const [updates, setUpdates] = useState<GuardianUpdate[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const load = async (value = code) => {
    const clean = value.trim();
    if (!clean) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await guardianService.updatesFor(clean);
      log.info('guardian updates loaded', { count: result.length });
      setUpdates([...result].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    } catch (error) {
      log.warn('guardian updates not loaded', { online, error });
      setUpdates(null);
      if (error instanceof ApiError && error.kind === 'notFound') setStatus(fail(t('invalidCode')));
      else setStatus(fail(online ? t('somethingWrong') : t('needOnline')));
    } finally {
      setBusy(false);
    }
  };

  const changeCode = (value: string) => setCode(cleanCode(value));

  useDevControl('guardian-code-input', { kind: 'input', label: t('enterCode'), onChangeText: changeCode, value: code });
  useDevPage('guardianView', {
    actions: {
      setCode: { args: '{ code: string }', run: (a) => changeCode(arg.str(a, 'code')) },
      load: {
        args: '{ code?: string }',
        description: 'Load updates for the entered (or given) code',
        run: (a) => {
          const given = arg.optStr(a, 'code');
          if (given !== undefined) changeCode(given);
          return load(given !== undefined ? cleanCode(given) : code);
        },
      },
    },
    getState: () => ({ code, busy, online, updates, status }),
  });

  return {
    t,
    code,
    setCode: changeCode,
    load: () => void load(),
    busy,
    updates,
    when: (update: GuardianUpdate) => t('sentAt', { when: formatDate(update.createdAt) }),
    status: status ?? (online ? info(t('guardianViewIntro')) : info(t('needOnline'))),
  };
}
