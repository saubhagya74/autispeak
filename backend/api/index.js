import 'reflect-metadata';
import { createApp } from '../dist/bootstrap.js';
import { loadConfig } from '../dist/config/config.js';
import { DatabaseService } from '../dist/database/database.service.js';

let appPromise;

export default async function handler(request, response) {
  const route = request.query?.__vercel_path;
  if (typeof route === 'string' || Array.isArray(route)) {
    const url = new URL(request.url ?? '/', 'http://vercel.local');
    const routePath = (Array.isArray(route) ? route : [route])
      .flatMap((segment) => segment.split('/'))
      .filter(Boolean)
      .join('/');
    url.searchParams.delete('__vercel_path');
    request.url = `/api/${routePath}${url.search}`;
  }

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
