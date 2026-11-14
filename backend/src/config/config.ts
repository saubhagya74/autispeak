export interface AppConfig {
  port: number;
  host: string;
  dbPath: string;
  jwtSecret: string;
  foundryProjectEndpoint: string;
  foundryAgentName: string;
  speechRegion: string;
  speechResourceId: string;
  appInsightsConnection: string;
  dailyAiLimitPerDevice: number;
  dailyTtsLimitPerDevice: number;
  dailyAiLimitGlobal: number;
  maxOutputTokens: number;
  aiTimeoutMs: number;
}

export const APP_CONFIG = Symbol('APP_CONFIG');

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);

export function loadConfig(env: NodeJS.ProcessEnv = process.env, secrets: Record<string, string> = {}): AppConfig {
  const jwtSecret = secrets['jwt-secret'] ?? env.JWT_SECRET ?? '';
  if (jwtSecret.length < 32) throw new Error('JWT secret missing or too short (set JWT_SECRET or KEY_VAULT_URL)');
  return {
    port: num(env.PORT, 3000),
    host: env.HOST ?? '127.0.0.1',
    dbPath: env.DB_PATH ?? './autispeak.db',
    jwtSecret,
    foundryProjectEndpoint: (env.FOUNDRY_PROJECT_ENDPOINT ?? '').replace(/\/$/, ''),
    foundryAgentName: env.FOUNDRY_AGENT_NAME ?? 'autispeak-message-engine',
    speechRegion: env.SPEECH_REGION ?? '',
    speechResourceId: env.SPEECH_RESOURCE_ID ?? '',
    appInsightsConnection: secrets['appinsights-connection'] ?? env.APPLICATIONINSIGHTS_CONNECTION_STRING ?? '',
    dailyAiLimitPerDevice: num(env.DAILY_AI_LIMIT, 60),
    dailyTtsLimitPerDevice: num(env.DAILY_TTS_LIMIT, 200),
    dailyAiLimitGlobal: num(env.GLOBAL_DAILY_AI_LIMIT, 3000),
    maxOutputTokens: num(env.MAX_OUTPUT_TOKENS, 300),
    aiTimeoutMs: num(env.AI_TIMEOUT_MS, 8000),
  };
}
