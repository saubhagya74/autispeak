import { Injectable } from '@nestjs/common';
import { AiClient, ContentFilteredError } from '../ai/ai.client.js';
import { BudgetService } from '../quota/budget.service.js';
import { QuotaService, type QuotaState } from '../quota/quota.service.js';
import { TelemetryService } from '../telemetry/telemetry.service.js';
import type { Language, MessageResult, Style } from './message.types.js';
import { validateMessage } from './message.validator.js';
import { buildTemplateMessage } from './template.js';

export interface GenerateResponse extends MessageResult {
  source: 'ai' | 'template';
  quota: QuotaState;
}

@Injectable()
export class MessagesService {
  constructor(
    private readonly ai: AiClient,
    private readonly quota: QuotaService,
    private readonly budget: BudgetService,
    private readonly telemetry: TelemetryService,
  ) {}

  async generate(deviceId: string, selections: string[], style: Style, language: Language): Promise<GenerateResponse> {
    const template = buildTemplateMessage(selections, language);
    if (!this.ai.enabled) return { ...template, source: 'template', quota: await this.quota.get(deviceId, 'ai') };
    if ((await this.budget.get()).exhausted) {
      this.telemetry.event('message_fallback', { reason: 'budget' });
      return { ...template, source: 'template', quota: await this.quota.get(deviceId, 'ai') };
    }

    const quota = await this.quota.consume(deviceId, 'ai');
    const started = Date.now();
    try {
      const { parsed, inputTokens, outputTokens } = await this.ai.generate(selections, style, language);
      const usd = this.budget.aiCost(inputTokens, outputTokens);
      await this.budget.record('ai', usd);
      // Small models sometimes leave the alternative blank; reuse the template one rather than discard a good suggestion.
      if (parsed && typeof parsed === 'object') {
        const p = parsed as Partial<MessageResult>;
        if (typeof p.alternative_message === 'string' && !p.alternative_message.trim() && typeof p.suggested_message === 'string' && p.suggested_message.trim()) {
          p.alternative_message = template.alternative_message;
        }
      }
      const check = validateMessage(parsed, selections, language);
      this.telemetry.event('message_generated', { valid: check.ok, reason: check.reason ?? 'ok', style, language, count: selections.length, inputTokens, outputTokens, usd, ms: Date.now() - started });
      if (!check.ok) return { ...template, source: 'template', quota };
      const r = parsed as MessageResult;
      return {
        suggested_message: r.suggested_message.trim(),
        alternative_message: r.alternative_message.trim(),
        // The model can never override what the user actually chose.
        source_selections: template.source_selections,
        clarification_required: r.clarification_required,
        clarification_question: r.clarification_required ? r.clarification_question.trim() : '',
        source: 'ai',
        quota,
      };
    } catch (err) {
      const filtered = err instanceof ContentFilteredError;
      this.telemetry.event('message_fallback', { reason: filtered ? 'content_filter' : 'error', ms: Date.now() - started });
      if (!filtered) this.telemetry.error(err, { area: 'ai' });
      return { ...template, source: 'template', quota };
    }
  }
}
