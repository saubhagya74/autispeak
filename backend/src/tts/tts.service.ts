import { BadRequestException, Inject, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { AzureTokenService, COGNITIVE_SCOPE } from '../azure/azure-token.service.js';
import { TelemetryService } from '../telemetry/telemetry.service.js';

export const VOICES = {
  en: ['en-US-AvaNeural', 'en-US-AndrewNeural', 'en-IN-NeerjaNeural', 'en-IN-PrabhatNeural'],
  ne: ['ne-NP-HemkalaNeural', 'ne-NP-SagarNeural'],
} as const;
const LOCALE = { en: 'en-US', ne: 'ne-NP' } as const;

const escapeXml = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', "'": '&apos;', '"': '&quot;' })[c]!);

export function buildSsml(text: string, language: 'en' | 'ne', voice: string, rate: number) {
  const pct = Math.round((rate - 1) * 100);
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${LOCALE[language]}"><voice name="${voice}"><prosody rate="${pct >= 0 ? '+' : ''}${pct}%">${escapeXml(text)}</prosody></voice></speak>`;
}

/** Azure AI Speech neural TTS with Entra auth and a small in-memory cache (saves cost for repeated phrases). */
@Injectable()
export class TtsService {
  private readonly cache = new Map<string, Buffer>();
  private readonly maxCache = 200;

  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly tokens: AzureTokenService,
    private readonly telemetry: TelemetryService,
  ) {}

  async synthesize(text: string, language: 'en' | 'ne', voice: string | undefined, rate = 1): Promise<Buffer> {
    if (!this.config.speechRegion || !this.config.speechResourceId) throw new ServiceUnavailableException('Speech is not configured');
    const allowed: readonly string[] = VOICES[language];
    const chosen = voice ?? allowed[0];
    if (!allowed.includes(chosen)) throw new BadRequestException('Unsupported voice for this language');
    const key = createHash('sha256').update(`${chosen}|${rate}|${text}`).digest('hex');
    const hit = this.cache.get(key);
    if (hit) return hit;

    const token = await this.tokens.getToken(COGNITIVE_SCOPE);
    const started = Date.now();
    const res = await fetch(`https://${this.config.speechRegion}.tts.speech.microsoft.com/cognitiveservices/v1`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer aad#${this.config.speechResourceId}#${token}`,
        'Content-Type': 'application/ssml+xml',
        'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3',
        'User-Agent': 'autispeak-api',
      },
      body: buildSsml(text, language, chosen, rate),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      this.telemetry.event('tts_failed', { status: res.status });
      throw new ServiceUnavailableException('Speech service unavailable');
    }
    const audio = Buffer.from(await res.arrayBuffer());
    this.telemetry.event('tts_synthesized', { language, chars: text.length, ms: Date.now() - started });
    if (this.cache.size >= this.maxCache) this.cache.delete(this.cache.keys().next().value!);
    this.cache.set(key, audio);
    return audio;
  }
}
