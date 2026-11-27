import 'reflect-metadata';
import { loadConfig } from './config/config.js';
import { createApp } from './bootstrap.js';
import { DatabaseService } from './database/database.service.js';

async function main() {
  const config = loadConfig(process.env);
  const app = await createApp(config);
  const database = app.get(DatabaseService);
  database.prune();
  setInterval(() => database.prune(), 6 * 60 * 60_000).unref();
  await app.listen(config.port, config.host);
  const ai = config.aiApiKey ? `${config.aiModel} @ ${config.aiBaseUrl}` : 'off (template sentences only)';
  const tts = config.ttsModel && config.ttsApiKey ? config.ttsModel : 'off (phone voice)';
  console.log(`AutiSpeak API listening on http://${config.host}:${config.port}/api  ai=${ai}  tts=${tts}  budget=$${config.monthlyBudgetUsd}/month`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
