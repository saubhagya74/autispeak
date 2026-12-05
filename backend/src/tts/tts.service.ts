import { Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { BudgetService } from '../quota/budget.service.js';
import { TelemetryService } from '../telemetry/telemetry.service.js';

/** OpenAI speech voices. Each one speaks every supported language. */
export const VOICES = ['nova', 'shimmer', 'coral', 'alloy', 'echo', 'onyx', 'sage', 'ash'] as const;

const INSTRUCTIONS = {
  en: 'Speak clearly and calmly at a steady, even pace. Neutral, friendly tone. No dramatic emphasis.',
  ne: 'Speak in Nepali. Speak clearly and calmly at a steady, even pace. Neutral, friendly tone.',
} as const;

/**
 * Server voice through an OpenAI-compatible /audio/speech endpoint, with a small in-memory cache
 * (repeated phrases cost nothing). When TTS_MODEL is empty, or the budget is used up, it answers 503
 * and the app speaks with the phone's own voice instead.
 */
@Injectable()
export class TtsService {
  private readonly cache = new Map<string, Buffer>();
  private readonly maxCache = 200;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly budget: BudgetService,
    private readonly telemetry: TelemetryService,
  ) {}

  get enabled() {
    return Boolean(this.config.ttsModel && this.config.ttsApiKey);
  }

  /** Unknown voices (for example voice ids saved by v1.0 apps) use the default voice. */
  resolveVoice(voice: string | undefined): string {
    return voice && (VOICES as readonly string[]).includes(voice) ? voice : this.config.ttsDefaultVoice;
  }

  async synthesize(text: string, language: 'en' | 'ne', voice: string | undefined, rate = 1): Promise<Buffer> {
    if (!this.enabled) throw new ServiceUnavailableException('Server voice is not configured');
    const chosen = this.resolveVoice(voice);
    const key = createHash('sha256').update(`${chosen}|${language}|${rate}|${text}`).digest('hex');
    const hit = this.cache.get(key);
    if (hit) return hit;
    if ((await this.budget.get()).exhausted) throw new ServiceUnavailableException('Monthly budget used up');

    const { ttsBaseUrl, ttsApiKey, ttsModel } = this.config;
    const started = Date.now();
    const res = await fetch(`${ttsBaseUrl}/audio/speech`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${ttsApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: ttsModel,
        voice: chosen,
        input: text,
        response_format: 'mp3',
        speed: rate,
        // Only the gpt-4o* speech models understand style instructions.
        ...(ttsModel.startsWith('gpt-4o') ? { instructions: INSTRUCTIONS[language] } : {}),
      }),
      signal: AbortSignal.timeout(10_000),
    }).catch((err: Error) => {
      this.telemetry.error(err, { area: 'tts' });
      throw new ServiceUnavailableException('Speech service unavailable');
    });
    if (!res.ok) {
      this.telemetry.event('tts_failed', { status: res.status });
      throw new ServiceUnavailableException('Speech service unavailable');
    }
    const audio = Buffer.from(await res.arrayBuffer());
    const usd = this.budget.ttsCost(text.length);
    await this.budget.record('tts', usd);
    this.telemetry.event('tts_synthesized', { language, chars: text.length, usd, ms: Date.now() - started });
    if (this.cache.size >= this.maxCache) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, audio);
    return audio;
  }
}
