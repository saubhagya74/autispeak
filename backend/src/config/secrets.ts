import { DefaultAzureCredential } from '@azure/identity';
import { SecretClient } from '@azure/keyvault-secrets';

const SECRET_NAMES = ['jwt-secret', 'appinsights-connection'];

/** Loads secrets from Azure Key Vault using the VM's managed identity (or az login locally). */
export async function loadSecrets(vaultUrl: string | undefined): Promise<Record<string, string>> {
  if (!vaultUrl) return {};
  const client = new SecretClient(vaultUrl, new DefaultAzureCredential());
  const out: Record<string, string> = {};
  for (const name of SECRET_NAMES) {
    try {
      const s = await client.getSecret(name);
      if (s.value) out[name] = s.value;
    } catch (e) {
      console.warn(`Key Vault secret ${name} not loaded: ${(e as Error).message}`);
    }
  }
  return out;
}
