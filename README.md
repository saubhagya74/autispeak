# AutiSpeak

**Your voice. Your choices. Your way.**

AutiSpeak is an AAC (augmentative and alternative communication) app for autistic people.
The user picks pictograms. AutiSpeak then helps turn **exactly what they chose** into a clear sentence they can speak or show.

> AutiSpeak doesn't decide what you want to say. It helps you say what you've already chosen.

| Folder | What |
| --- | --- |
| `app/` | Expo / React Native app, using the `rn-angular-template` architecture |
| `backend/` | NestJS 12 API (ESM, SQLite), running on `carcam-vm` alongside CarCam |
| `infra/` | Azure provisioning plus the Foundry agent instructions and schema |

## Architecture

```
 App (Expo) ──HTTPS──► autispeak-np.centralindia.cloudapp.azure.com   (dedicated public IP)
                         │ iptables 80/443 → Caddy 8080/8443 (Let's Encrypt)
                         │ [CarCam keeps :80/:443 on its own IP, untouched]
                         ▼
                 NestJS API 127.0.0.1:3000  (systemd, SQLite in /var/lib/autispeak)
                   │ VM managed identity (no API keys anywhere)
       ┌───────────┼─────────────────────┬────────────────────────┐
       ▼           ▼                     ▼                        ▼
 Azure AI Foundry   Azure AI Speech      Key Vault                Application Insights
 prompt agent       neural TTS           (private endpoint        + Log Analytics
 autispeak-message- en + ne-NP voices    in the VM VNet)          + availability test
 engine (gpt-4.1-mini)                                            + email alert
```

### Intent-preserving message engine
1. The app sends only the selected labels, style and language. It sends no personal data, and the server stores nothing from this call.
2. The Foundry prompt agent returns strict JSON: `suggested_message`, `alternative_message`, `source_selections`, `clarification_required` and `clarification_question`. A json_schema bound to the agent enforces this shape.
3. The API **validates** the response. It checks:
   - the schema and message length
   - that there are no links
   - that there are no invented feelings
   - that every selection is still represented

   `source_selections` is always overwritten with what the user actually chose.
4. The API falls back to a **deterministic template sentence** for:
   - anything suspicious in the response
   - a content-filter hit, such as prompt injection
   - a timeout
   - an exhausted quota

   The board works fully offline.
5. The user always accepts, edits or rejects the result. Nothing is spoken automatically.

### Limits (cost and safety)
| Layer | Limit |
| --- | --- |
| Model deployment | GlobalStandard capacity **20K tokens/min** |
| Per request | `max_output_tokens` 300; at most 12 selections of 40 chars each; 8 s timeout |
| Per device per day | **60 AI** messages and **200 TTS** calls (SQLite counters; HTTP 429 → template) |
| Global per day | **3000 AI** calls across all devices |
| HTTP | 60 requests/min per IP (Nest throttler); 16 KB request bodies |
| Content safety | Azure OpenAI default content filters plus the jailbreak (prompt shield) filter |
| Money | Azure budget of **$20/month** on `autispeak-rg`, with email at 80% and 100% |

### Privacy
- Each device gets an anonymous token. No name, email or phone number is collected.
- No message history is stored. Only phrases the user explicitly saves are kept.
- Guardian updates are sent only when the user has created a share code **and** presses send. Updates expire after 7 days, and the user can revoke the link at any time.
- `DELETE /api/me` erases everything for the device.
- Telemetry never contains message text.

## Azure resources
| Resource | Name | Region |
| --- | --- | --- |
| Resource group | `autispeak-rg` | centralindia |
| Foundry (AIServices) account and project | `autispeak-ai-se18360` / `autispeak` | swedencentral* |
| Model deployment | `gpt-4.1-mini` (GlobalStandard, 20K TPM) | swedencentral |
| Foundry agent | `autispeak-message-engine` | – |
| Speech | the same AIServices account | swedencentral |
| Key Vault | `autispeak-kv7516`, with a private endpoint and private DNS zone | centralindia |
| Log Analytics / App Insights | `autispeak-logs` / `autispeak-insights` | centralindia |
| Availability test and alert | `autispeak-health` / `autispeak-down` → action group `autispeak-owner` | – |
| Budget | `autispeak-monthly` ($20) | – |
| Public IP | `autispeak-pip` → `autispeak-np.centralindia.cloudapp.azure.com` | CARCAM-RG |
| VM | `carcam-vm` (shared with CarCam; Standard_B2als_v2; system-assigned managed identity) | CARCAM-RG |

\* centralindia only offers provisioned (PTU) SKUs for these models.
A subscription policy forces Key Vault public access off, so the API reaches the vault through the private endpoint.

VM RBAC roles:
- `Foundry User` and `Cognitive Services Speech User` on the AI account
- `Key Vault Secrets User` on the vault

## API
Base URL: `https://autispeak-np.centralindia.cloudapp.azure.com/api`

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/health` | Public. |
| POST | `/auth/device` | `{deviceId?}` → `{token, deviceId}` |
| POST | `/messages/generate` | `{selections[], style, language}` |
| POST | `/tts` | `{text, language, voice?, rate?}` → audio/mpeg |
| GET / PUT | `/profile` | Communication preferences. |
| GET / POST / DELETE | `/phrases`, `/phrases/:id` | Saved phrases. |
| POST / GET / DELETE | `/guardian/link` | Consent-based share code. |
| POST | `/guardian/updates` | Sent only when the user explicitly chooses to. |
| GET | `/guardian/:code/updates` | Guardian view. Public and throttled. |
| DELETE | `/me` | Erases all data for the device. |

## Development
```bash
# backend
cd backend && npm ci && npm test
JWT_SECRET=<32+ chars> FOUNDRY_PROJECT_ENDPOINT=https://autispeak-ai-se18360.services.ai.azure.com/api/projects/autispeak \
  SPEECH_REGION=swedencentral SPEECH_RESOURCE_ID=<AIServices resource id> npm run dev   # uses your az login
./deploy/deploy.sh            # build, test and ship to carcam-vm via az vm run-command

# Foundry agent (new version after editing infra/agent-instructions.md)
FOUNDRY_PROJECT_ENDPOINT=... ./infra/create-agent.sh

# app
cd app && npm ci && npx expo start
```

## Credits
Pictograms are from **ARASAAC** (https://arasaac.org). Author: Sergio Palao. Property of the Government of Aragón (Spain). They are licensed **CC BY-NC-SA 4.0**, so AutiSpeak is non-commercial.
