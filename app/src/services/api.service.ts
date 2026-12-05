import * as SecureStore from 'expo-secure-store';

import { config, DEFAULT_API_BASE_URL } from '../core/config';
import { createLogger } from '../core/logger';
import type { DisplayMode, Language, MessageStyle, TextScale, ThemeName } from '../core/preferences';

const log = createLogger('api');
const TOKEN_KEY = 'autispeak.token';
const DEVICE_KEY = 'autispeak.deviceId';
const BASE_URL_KEY = 'dev.apiBaseUrl';

export type ApiErrorKind = 'offline' | 'timeout' | 'unauthorized' | 'limit' | 'notFound' | 'server' | 'bad';

/** Every failed request becomes an ApiError so callers can fall back gracefully. */
export class ApiError extends Error {
  constructor(
    public kind: ApiErrorKind,
    message: string,
    public status = 0,
    public body: unknown = null,
  ) {
    super(message);
  }
}

export interface Quota {
  used: number;
  limit: number;
}

export interface GenerateRequest {
  selections: string[];
  style: MessageStyle;
  language: Language;
}

export interface GenerateResponse {
  suggested_message: string;
  alternative_message: string;
  source_selections: string[];
  clarification_required: boolean;
  clarification_question: string;
  source: 'ai' | 'template';
  quota: Quota;
}

export interface Health {
  ok: boolean;
  ai: boolean;
  model: string | null;
  speech: boolean;
  budget?: { month: string; limitUsd: number; spentUsd: number; exhausted: boolean };
}

export interface TtsRequest {
  text: string;
  language: Language;
  voice?: string;
  rate?: number;
}

export interface Profile {
  style: MessageStyle;
  language: Language;
  speechRate: number;
  voice: string;
  displayMode: DisplayMode;
  textScale: TextScale;
  theme: ThemeName;
  reduceMotion: boolean;
  aiEnabled: boolean;
}

export interface RemotePhrase {
  id: string;
  text: string;
  language: Language;
  createdAt: string;
}

export interface GuardianUpdate {
  text: string;
  createdAt: string;
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  timeoutMs?: number;
  binary?: boolean;
}

let tokenCache: string | null = null;
let registering: Promise<string> | null = null;
let baseUrl: string | null = null;

/** Backend address: the Developer page override if one was saved, else the build-time default. */
async function apiBase(): Promise<string> {
  if (baseUrl === null) {
    let saved: string | null = null;
    try {
      saved = await SecureStore.getItemAsync(BASE_URL_KEY);
    } catch {
      saved = null;
    }
    const resolved: string = saved || DEFAULT_API_BASE_URL;
    baseUrl = resolved;
    return resolved;
  }
  return baseUrl;
}

/** Accepts "192.168.1.5:3000", "http://host:3000" or ".../api"; returns "<scheme>://host[:port]/api". */
export function normaliseBaseUrl(input: string): string | null {
  let value = input.trim();
  if (!value) return null;
  if (!/^https?:\/\//i.test(value)) value = `http://${value}`;
  try {
    const url = new URL(value);
    if (!['http:', 'https:'].includes(url.protocol) || !url.hostname || url.username || url.password || url.search || url.hash) return null;
    const path = url.pathname.replace(/\/+$/, '');
    return `${url.protocol}//${url.host}${path.endsWith('/api') ? path : `${path}/api`}`;
  } catch {
    return null;
  }
}

async function register(): Promise<string> {
  const deviceId = (await SecureStore.getItemAsync(DEVICE_KEY)) ?? undefined;
  log.info('registering device', { known: !!deviceId });
  const result = await raw<{ token: string; deviceId: string }>('/auth/device', { method: 'POST', body: deviceId ? { deviceId } : {}, auth: false });
  await SecureStore.setItemAsync(TOKEN_KEY, result.token);
  await SecureStore.setItemAsync(DEVICE_KEY, result.deviceId);
  tokenCache = result.token;
  return result.token;
}

async function token(forceNew = false): Promise<string> {
  if (!forceNew) {
    tokenCache ??= await SecureStore.getItemAsync(TOKEN_KEY);
    if (tokenCache) return tokenCache;
  }
  registering ??= register().finally(() => {
    registering = null;
  });
  return registering;
}

/** Path safe to log: guardian share codes are secrets, so they are masked. */
function logPath(path: string): string {
  return path.replace(/^\/guardian\/(?!link|updates)[^/]+/, '/guardian/***');
}

function kindForStatus(status: number): ApiErrorKind {
  if (status === 401) return 'unauthorized';
  if (status === 404) return 'notFound';
  if (status === 429) return 'limit';
  if (status >= 500) return 'server';
  return 'bad';
}

async function raw<T>(path: string, options: RequestOptions = {}, bearer?: string): Promise<T> {
  const { method = 'GET', body, timeoutMs = config.requestTimeoutMs, binary } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const started = Date.now();
  const safePath = logPath(path);
  log.debug('request', { method, path: safePath, auth: !!bearer });
  const headers: Record<string, string> = { Accept: binary ? 'audio/mpeg' : 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (bearer) headers.Authorization = `Bearer ${bearer}`;
  let response: Response;
  try {
    response = await fetch(`${await apiBase()}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: controller.signal,
    });
  } catch (error) {
    const aborted = controller.signal.aborted;
    log.warn('request failed', { method, path: safePath, ms: Date.now() - started, reason: aborted ? 'timeout' : String(error) });
    throw new ApiError(aborted ? 'timeout' : 'offline', aborted ? 'Request timed out' : 'Network unavailable');
  } finally {
    clearTimeout(timer);
  }
  if (!response.ok) {
    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      // Error bodies are optional.
    }
    log.warn('request error', { method, path: safePath, status: response.status, ms: Date.now() - started, body: payload });
    throw new ApiError(kindForStatus(response.status), `HTTP ${response.status}`, response.status, payload);
  }
  log.info('response', { method, path: safePath, status: response.status, ms: Date.now() - started });
  try {
    if (binary) return (await response.arrayBuffer()) as T;
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  } catch (error) {
    log.warn('bad response body', { method, path: safePath, status: response.status, error });
    throw new ApiError('bad', 'Unreadable response', response.status);
  }
}

/** Authenticated request; re-registers the device once on 401. */
async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (options.auth === false) return raw<T>(path, options);
  try {
    return await raw<T>(path, options, await token());
  } catch (error) {
    if (error instanceof ApiError && error.kind === 'unauthorized') {
      log.info('token rejected, registering again', { path: logPath(path) });
      return raw<T>(path, options, await token(true));
    }
    throw error;
  }
}

/** Typed client for the AutiSpeak backend. Every call can fail; callers must have an offline path. */
export const apiService = {
  health: () => request<Health>('/health', { auth: false }),

  getBaseUrl: apiBase,
  defaultBaseUrl: DEFAULT_API_BASE_URL,

  /** Points the app at another backend. Tokens belong to one server, so the old one is dropped. */
  async setBaseUrl(input: string | null): Promise<string> {
    const next = input === null ? DEFAULT_API_BASE_URL : normaliseBaseUrl(input);
    if (!next) throw new ApiError('bad', 'Enter a valid HTTP or HTTPS backend address');
    log.info('backend address changed', { url: next, isDefault: next === DEFAULT_API_BASE_URL });
    if (next === DEFAULT_API_BASE_URL) await SecureStore.deleteItemAsync(BASE_URL_KEY);
    else await SecureStore.setItemAsync(BASE_URL_KEY, next);
    baseUrl = next;
    tokenCache = null;
    registering = null;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    return next;
  },

  generate: (body: GenerateRequest) => request<GenerateResponse>('/messages/generate', { method: 'POST', body }),

  tts: (body: TtsRequest) => request<ArrayBuffer>('/tts', { method: 'POST', body, binary: true, timeoutMs: config.ttsTimeoutMs }),

  getProfile: () => request<Profile>('/profile'),
  putProfile: (profile: Partial<Profile>) => request<Profile>('/profile', { method: 'PUT', body: profile }),

  listPhrases: () => request<RemotePhrase[]>('/phrases'),
  addPhrase: (text: string, language: Language) => request<RemotePhrase>('/phrases', { method: 'POST', body: { text, language } }),
  deletePhrase: (id: string) => request<{ ok: true }>(`/phrases/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  createGuardianLink: () => request<{ code: string }>('/guardian/link', { method: 'POST' }),
  getGuardianLink: () => request<{ code: string | null }>('/guardian/link'),
  deleteGuardianLink: () => request<{ ok: true }>('/guardian/link', { method: 'DELETE' }),
  sendGuardianUpdate: (text: string) => request<{ ok: true }>('/guardian/updates', { method: 'POST', body: { text } }),
  guardianUpdates: (code: string) => request<GuardianUpdate[]>(`/guardian/${encodeURIComponent(code)}/updates`, { auth: false }),

  deleteMe: () => request<{ ok: true }>('/me', { method: 'DELETE' }),

  /** Forgets the device token (after "Delete all my data"). */
  async forgetDevice() {
    log.info('forgetting device token');
    tokenCache = null;
    await SecureStore.deleteItemAsync(TOKEN_KEY);
    await SecureStore.deleteItemAsync(DEVICE_KEY);
  },
};
