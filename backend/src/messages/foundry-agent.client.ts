import { Inject, Injectable } from '@nestjs/common';
import { APP_CONFIG, type AppConfig } from '../config/config.js';
import { AzureTokenService, FOUNDRY_SCOPE } from '../azure/azure-token.service.js';
import type { Language, Style } from './message.types.js';

export class ContentFilteredError extends Error {}

export interface AgentCallResult {
  parsed: unknown;
  totalTokens: number;
}

/** Calls the "autispeak-message-engine" prompt agent in Azure AI Foundry (Responses API). */
@Injectable()
export class FoundryAgentClient {
  constructor(@Inject(APP_CONFIG) private readonly config: AppConfig, private readonly tokens: AzureTokenService) {}

  get enabled() {
    return Boolean(this.config.foundryProjectEndpoint);
  }

  async generate(selections: string[], style: Style, language: Language): Promise<AgentCallResult> {
    const token = await this.tokens.getToken(FOUNDRY_SCOPE);
    const res = await fetch(`${this.config.foundryProjectEndpoint}/openai/v1/responses`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        input: JSON.stringify({ selections, style, language }),
        agent_reference: { name: this.config.foundryAgentName, type: 'agent_reference' },
        max_output_tokens: this.config.maxOutputTokens,
        store: false,
      }),
      signal: AbortSignal.timeout(this.config.aiTimeoutMs),
    });
    const body = (await res.json().catch(() => ({}))) as Record<string, any>;
    if (!res.ok) {
      if (body?.error?.code === 'content_filter') throw new ContentFilteredError('content_filter');
      throw new Error(`Foundry agent HTTP ${res.status}: ${body?.error?.code ?? 'unknown'}`);
    }
    const text: string =
      body.output_text ??
      (body.output ?? [])
        .filter((o: any) => o.type === 'message')
        .flatMap((o: any) => o.content ?? [])
        .filter((c: any) => c.type === 'output_text')
        .map((c: any) => c.text)
        .join('');
    return { parsed: JSON.parse(text), totalTokens: body.usage?.total_tokens ?? 0 };
  }
}
