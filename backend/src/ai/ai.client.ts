import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { MESSAGE_SCHEMA, SYSTEM_PROMPT } from '../messages/prompt.js';
import type { Language, Style } from '../messages/message.types.js';

export class ContentFilteredError extends Error {}

export interface AiCallResult {
  parsed: unknown;
  inputTokens: number;
  outputTokens: number;
}

/** Small local models sometimes wrap JSON in ``` fences; strip them before parsing. */
export function parseJsonReply(text: string): unknown {
  const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/```$/, '').trim();
  return JSON.parse(clean);
}

/**
 * OpenAI-compatible Chat Completions client. Works with api.openai.com, OpenRouter, Groq
 * and a local Ollama, chosen only by AI_BASE_URL / AI_API_KEY / AI_MODEL.
 */
@Injectable()
export class AiClient {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig) {}

  get enabled() {
    return Boolean(this.config.aiApiKey && this.config.aiModel);
  }

  async generate(selections: string[], style: Style, language: Language): Promise<AiCallResult> {
    const { aiBaseUrl, aiApiKey, aiModel, maxOutputTokens, aiTimeoutMs, aiReasoningEffort } = this.config;
    // Reasoning-family models (o*, gpt-5*) only accept max_completion_tokens and default temperature;
    // low reasoning effort keeps replies inside the app's 8 s timeout.
    const reasoning = /^(o\d|gpt-5)/.test(aiModel);
    const res = await fetch(`${aiBaseUrl}/chat/completions`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${aiApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: aiModel,
        messages: [
          { role: 'system', content: SYSTEM_PROMPT },
          { role: 'user', content: JSON.stringify({ selections, style, language }) },
        ],
        response_format: { type: 'json_schema', json_schema: { name: 'autispeak_message', strict: true, schema: MESSAGE_SCHEMA } },
        ...(reasoning
          ? { max_completion_tokens: maxOutputTokens * 4, ...(aiReasoningEffort ? { reasoning_effort: aiReasoningEffort } : {}) }
          : { max_tokens: maxOutputTokens, temperature: 0.2 }),
      }),
      signal: AbortSignal.timeout(aiTimeoutMs),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      if (body?.error?.code === 'content_filter') throw new ContentFilteredError('content_filter');
      throw new Error(`AI HTTP ${res.status}: ${body?.error?.code ?? body?.error?.type ?? 'unknown'}`);
    }
    const choice = body.choices?.[0];
    if (choice?.finish_reason === 'content_filter' || choice?.message?.refusal) throw new ContentFilteredError('content_filter');
    const text: string = choice?.message?.content ?? '';
    return {
      parsed: parseJsonReply(text),
      inputTokens: body.usage?.prompt_tokens ?? 0,
      outputTokens: body.usage?.completion_tokens ?? 0,
    };
  }
}
