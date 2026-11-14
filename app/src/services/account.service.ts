import { createLogger } from '../core/logger';
import { apiService } from './api.service';
import { databaseService } from './database.service';
import { photoService } from './photo.service';
import { speechService } from './speech.service';

const log = createLogger('account');

/** "Delete all my data": server first (best effort), then everything on the phone. */
export const accountService = {
  async deleteEverything(): Promise<{ serverDeleted: boolean }> {
    log.warn('delete everything requested');
    speechService.stop();
    let serverDeleted = false;
    try {
      await apiService.deleteMe();
      serverDeleted = true;
    } catch (error) {
      log.warn('server data not deleted', { error });
    }
    await databaseService.wipe();
    photoService.removeAll();
    if (serverDeleted) await apiService.forgetDevice();
    log.info('everything deleted', { serverDeleted });
    return { serverDeleted };
  },
};
