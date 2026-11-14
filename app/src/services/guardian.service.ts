import { apiService, type GuardianUpdate } from './api.service';
import { databaseService } from './database.service';

const CODE_KEY = 'guardianCode';

/** Consent-based guardian sharing. Nothing is ever sent unless the user presses "Send". */
export const guardianService = {
  /** Locally remembered code, so "Send to my guardian" can show offline-aware state instantly. */
  localCode: () => databaseService.getValue<string>(CODE_KEY),

  /** Refreshes the code from the server; keeps the local copy when offline. */
  async refreshCode(): Promise<string | null> {
    const { code } = await apiService.getGuardianLink();
    if (code) await databaseService.setValue(CODE_KEY, code);
    else await databaseService.removeValue(CODE_KEY);
    return code;
  },

  async createCode(): Promise<string> {
    const { code } = await apiService.createGuardianLink();
    await databaseService.setValue(CODE_KEY, code);
    return code;
  },

  async revoke() {
    await apiService.deleteGuardianLink();
    await databaseService.removeValue(CODE_KEY);
  },

  send: (text: string) => apiService.sendGuardianUpdate(text),

  updatesFor: (code: string): Promise<GuardianUpdate[]> => apiService.guardianUpdates(code.trim().toUpperCase()),
};
