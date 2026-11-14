import { createLogger } from '../core/logger';
import { apiService, type GuardianUpdate } from './api.service';
import { databaseService } from './database.service';

const log = createLogger('guardian');
const CODE_KEY = 'guardianCode';

/** Consent-based guardian sharing. Nothing is ever sent unless the user presses "Send". */
export const guardianService = {
  /** Locally remembered code, so "Send to my guardian" can show offline-aware state instantly. */
  localCode: () => databaseService.getValue<string>(CODE_KEY),

  /** Refreshes the code from the server; keeps the local copy when offline. */
  async refreshCode(): Promise<string | null> {
    const { code } = await apiService.getGuardianLink();
    log.debug('guardian code refreshed', { linked: !!code });
    if (code) await databaseService.setValue(CODE_KEY, code);
    else await databaseService.removeValue(CODE_KEY);
    return code;
  },

  async createCode(): Promise<string> {
    const { code } = await apiService.createGuardianLink();
    log.info('guardian code created');
    await databaseService.setValue(CODE_KEY, code);
    return code;
  },

  async revoke() {
    await apiService.deleteGuardianLink();
    await databaseService.removeValue(CODE_KEY);
    log.info('guardian code revoked');
  },

  async send(text: string) {
    log.info('sending message to guardian', { length: text.length });
    const result = await apiService.sendGuardianUpdate(text);
    log.info('message sent to guardian');
    return result;
  },

  updatesFor: (code: string): Promise<GuardianUpdate[]> => apiService.guardianUpdates(code.trim().toUpperCase()),
};
