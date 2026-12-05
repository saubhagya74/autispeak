import 'reflect-metadata';
import { createApp } from '../dist/bootstrap.js';
import { loadConfig } from '../dist/config/config.js';
import { DatabaseService } from '../dist/database/database.service.js';

let appPromise;

export default async function handler(request, response) {
  if (!appPromise) {
    appPromise = (async () => {
      const app = await createApp(loadConfig(process.env));
      await app.init();
      await app.get(DatabaseService).prune();
      return app.getHttpAdapter().getInstance();
    })().catch((error) => {
      appPromise = undefined;
      throw error;
    });
  }
  const expressApp = await appPromise;
  return expressApp(request, response);
}
