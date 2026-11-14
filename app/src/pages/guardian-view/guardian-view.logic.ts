import { useState } from 'react';

import { formatDate } from '../../core/format';
import { useT } from '../../core/i18n';
import { ApiError, type GuardianUpdate } from '../../services/api.service';
import { guardianService } from '../../services/guardian.service';
import { useIsOnline } from '../../services/network.service';
import { fail, info, type Status } from '../../shared/status';

/** For a guardian: enter the share code and read the messages the person chose to send. */
export function useGuardianViewLogic() {
  const t = useT();
  const online = useIsOnline();
  const [code, setCode] = useState('');
  const [updates, setUpdates] = useState<GuardianUpdate[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<Status>(null);

  const load = async () => {
    const clean = code.trim();
    if (!clean) return;
    setBusy(true);
    setStatus(null);
    try {
      const result = await guardianService.updatesFor(clean);
      setUpdates([...result].sort((a, b) => b.createdAt.localeCompare(a.createdAt)));
    } catch (error) {
      setUpdates(null);
      if (error instanceof ApiError && error.kind === 'notFound') setStatus(fail(t('invalidCode')));
      else setStatus(fail(online ? t('somethingWrong') : t('needOnline')));
    } finally {
      setBusy(false);
    }
  };

  return {
    t,
    code,
    setCode: (value: string) => setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)),
    load: () => void load(),
    busy,
    updates,
    when: (update: GuardianUpdate) => t('sentAt', { when: formatDate(update.createdAt) }),
    status: status ?? (online ? info(t('guardianViewIntro')) : info(t('needOnline'))),
  };
}
