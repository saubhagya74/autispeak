import 'reflect-metadata';
import { loadConfig } from './config/config.js';
import { loadSecrets } from './config/secrets.js';
import { createApp } from './bootstrap.js';
import { DatabaseService } from './database/database.service.js';
import { TelemetryService } from './telemetry/telemetry.service.js';

async function main() {
  const secrets = await loadSecrets(process.env.KEY_VAULT_URL);
  const config = loadConfig(process.env, secrets);
  const app = await createApp(config);
  app.get(TelemetryService).init(config.appInsightsConnection);
  const database = app.get(DatabaseService);
  database.prune();
  setInterval(() => database.prune(), 6 * 60 * 60_000).unref();
  await app.listen(config.port, config.host);
  console.log(`AutiSpeak API listening on http://${config.host}:${config.port}/api (ai=${Boolean(config.foundryProjectEndpoint)})`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
