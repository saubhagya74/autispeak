import { Injectable } from '@nestjs/common';
import { DefaultAzureCredential, type AccessToken, type TokenCredential } from '@azure/identity';

export const FOUNDRY_SCOPE = 'https://ai.azure.com/.default';
export const COGNITIVE_SCOPE = 'https://cognitiveservices.azure.com/.default';

/** Entra ID tokens via managed identity (VM) or az login (dev). No API keys are used anywhere. */
@Injectable()
export class AzureTokenService {
  private readonly credential: TokenCredential = new DefaultAzureCredential();
  private readonly cache = new Map<string, AccessToken>();

  async getToken(scope: string): Promise<string> {
    const cached = this.cache.get(scope);
    if (cached && cached.expiresOnTimestamp - Date.now() > 5 * 60_000) return cached.token;
    const token = await this.credential.getToken(scope);
    if (!token) throw new Error(`Could not acquire token for ${scope}`);
    this.cache.set(scope, token);
    return token.token;
  }
}
