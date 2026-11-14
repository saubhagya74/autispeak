import { Injectable } from '@nestjs/common';
import { QuotaService, type QuotaState } from '../quota/quota.service.js';
import { TelemetryService } from '../telemetry/telemetry.service.js';
import { ContentFilteredError, FoundryAgentClient } from './foundry-agent.client.js';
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
    private readonly agent: FoundryAgentClient,
    private readonly quota: QuotaService,
    private readonly telemetry: TelemetryService,
  ) {}

  async generate(deviceId: string, selections: string[], style: Style, language: Language): Promise<GenerateResponse> {
    const template = buildTemplateMessage(selections, language);
    if (!this.agent.enabled) return { ...template, source: 'template', quota: this.quota.get(deviceId, 'ai') };

    const quota = this.quota.consume(deviceId, 'ai');
    const started = Date.now();
    try {
      const { parsed, totalTokens } = await this.agent.generate(selections, style, language);
      const check = validateMessage(parsed, selections, language);
      this.telemetry.event('message_generated', { valid: check.ok, reason: check.reason ?? 'ok', style, language, count: selections.length, tokens: totalTokens, ms: Date.now() - started });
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
      if (!filtered) this.telemetry.error(err, { area: 'foundry' });
      return { ...template, source: 'template', quota };
    }
  }
}
