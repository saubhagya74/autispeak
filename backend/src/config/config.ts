export interface AppConfig {
  port: number;
  host: string;
  databaseUrl: string;
  dbPath: string;
  jwtSecret: string;
  /** Any OpenAI-compatible API: OpenAI, OpenRouter, Groq, or a local Ollama (http://ollama:11434/v1). */
  aiBaseUrl: string;
  aiApiKey: string;
  aiModel: string;
  ttsBaseUrl: string;
  ttsApiKey: string;
  /** Empty = no server voice; the app then uses the phone's own text-to-speech. */
  ttsModel: string;
  ttsDefaultVoice: string;
  monthlyBudgetUsd: number;
  aiPriceInputPerMillion: number;
  aiPriceOutputPerMillion: number;
  ttsPricePerThousandChars: number;
  dailyAiLimitPerDevice: number;
  dailyTtsLimitPerDevice: number;
  dailyAiLimitGlobal: number;
  maxOutputTokens: number;
  aiReasoningEffort: string;
  aiTimeoutMs: number;
  logLevel: 'debug' | 'info' | 'warn' | 'error';
}

export const APP_CONFIG = Symbol('APP_CONFIG');

const num = (v: string | undefined, d: number) => (v && !Number.isNaN(Number(v)) ? Number(v) : d);
const str = (v: string | undefined, d = '') => (v ?? '').trim() || d;
/** Placeholders such as "<your-api-key>" or "sk-REPLACE_ME" count as "not set". */
const key = (v: string | undefined) => (/^<.*>$|REPLACE_ME|^changeme$/i.test(str(v)) ? '' : str(v));

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const jwtSecret = key(env.JWT_SECRET);
  if (jwtSecret.length < 32) throw new Error('JWT_SECRET missing or shorter than 32 characters (see backend/.env.example)');
  if (env.VERCEL && !str(env.DATABASE_URL)) throw new Error('DATABASE_URL is required on Vercel; configure persistent PostgreSQL');
  const aiBaseUrl = str(env.AI_BASE_URL, 'https://api.openai.com/v1').replace(/\/$/, '');
  const aiApiKey = key(env.AI_API_KEY);
  const level = str(env.LOG_LEVEL, 'info');
  return {
    port: num(env.PORT, 3000),
    host: str(env.HOST, '127.0.0.1'),
    databaseUrl: str(env.DATABASE_URL),
    dbPath: str(env.DB_PATH, './autispeak.db'),
    jwtSecret,
    aiBaseUrl,
    aiApiKey,
    aiModel: str(env.AI_MODEL, 'gpt-4o-mini'),
    ttsBaseUrl: str(env.TTS_BASE_URL, aiBaseUrl).replace(/\/$/, ''),
    ttsApiKey: key(env.TTS_API_KEY) || aiApiKey,
    ttsModel: env.TTS_MODEL === undefined ? 'gpt-4o-mini-tts' : str(env.TTS_MODEL),
    ttsDefaultVoice: str(env.TTS_VOICE, 'nova'),
    monthlyBudgetUsd: num(env.MONTHLY_BUDGET_USD, 10),
    aiPriceInputPerMillion: num(env.AI_PRICE_INPUT_PER_M, 0.15),
    aiPriceOutputPerMillion: num(env.AI_PRICE_OUTPUT_PER_M, 0.6),
    ttsPricePerThousandChars: num(env.TTS_PRICE_PER_1K_CHARS, 0.015),
    dailyAiLimitPerDevice: num(env.DAILY_AI_LIMIT, 60),
    dailyTtsLimitPerDevice: num(env.DAILY_TTS_LIMIT, 200),
    dailyAiLimitGlobal: num(env.GLOBAL_DAILY_AI_LIMIT, 3000),
    maxOutputTokens: num(env.MAX_OUTPUT_TOKENS, 300),
    aiReasoningEffort: env.AI_REASONING_EFFORT ?? 'low',
    aiTimeoutMs: num(env.AI_TIMEOUT_MS, 8000),
    logLevel: (['debug', 'info', 'warn', 'error'].includes(level) ? level : 'info') as AppConfig['logLevel'],
  };
}
