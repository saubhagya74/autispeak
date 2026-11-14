import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

import { createLogger, onLog, type LogEntry } from '../logger';
import { dispatch, onDevEvent, type DevEvent } from './dev-registry';

/**
 * WebSocket client that lets the local devtools server (devtools/server.mjs) drive the app.
 * Off by default; the Developer page turns it on. URL and auto-connect are kept in SecureStore.
 */

const log = createLogger('dev-socket');

export type DevSocketStatus = 'disconnected' | 'connecting' | 'connected' | 'error';

export interface DevSocketState {
  status: DevSocketStatus;
  url: string;
  autoConnect: boolean;
  lastError: string | null;
  connectedAt: number | null;
  commands: number;
}

/** 10.0.2.2 is the Android emulator's alias for the host machine. */
export const DEFAULT_DEV_URL = process.env.EXPO_PUBLIC_DEV_SERVER_URL || 'ws://10.0.2.2:8787/ws';
const URL_KEY = 'dev.serverUrl';
const AUTO_KEY = 'dev.autoConnect';
const MAX_BACKOFF_MS = 30000;

let state: DevSocketState = {
  status: 'disconnected',
  url: DEFAULT_DEV_URL,
  autoConnect: false,
  lastError: null,
  connectedAt: null,
  commands: 0,
};
const listeners = new Set<() => void>();
let socket: WebSocket | null = null;
let enabled = false;
let backoff = 1000;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let initialised = false;
let getRoute: () => string | null = () => null;

function setState(patch: Partial<DevSocketState>) {
  state = { ...state, ...patch };
  listeners.forEach((listener) => listener());
}

function send(message: object) {
  if (socket?.readyState !== WebSocket.OPEN) return;
  try {
    socket.send(JSON.stringify(message));
  } catch {
    // The close handler reconnects.
  }
}

export function deviceInfo() {
  const constants = Platform.constants as unknown as Record<string, unknown>;
  return {
    app: Constants.expoConfig?.slug ?? Constants.expoConfig?.name ?? 'app',
    name: Constants.expoConfig?.name,
    version: Constants.expoConfig?.version ?? '0.0.0',
    platform: Platform.OS,
    osVersion: String(Platform.Version),
    model: String(constants.Model ?? constants.model ?? constants.systemName ?? 'unknown'),
    brand: constants.Brand ? String(constants.Brand) : undefined,
    isDevice: Constants.isDevice ?? null,
    dev: __DEV__,
    route: getRoute(),
  };
}

async function handleMessage(raw: unknown) {
  let message: { type?: string; id?: string; action?: string; args?: unknown };
  try {
    message = JSON.parse(String(raw));
  } catch {
    log.warn('bad message from server', { raw: String(raw) });
    return;
  }
  if (message.type === 'cmd' && typeof message.action === 'string') {
    setState({ commands: state.commands + 1 });
    log.info('command received', { id: message.id, action: message.action, args: message.args });
    const result = await dispatch(message.action, message.args);
    send({ type: 'result', id: message.id, ...result });
  } else if (message.type === 'ping') {
    send({ type: 'pong', ts: Date.now() });
  }
}

function scheduleRetry() {
  if (!enabled || retryTimer) return;
  const delay = backoff;
  backoff = Math.min(backoff * 2, MAX_BACKOFF_MS);
  log.debug('reconnecting', { inMs: delay });
  retryTimer = setTimeout(() => {
    retryTimer = null;
    open();
  }, delay);
}

function open() {
  if (!enabled) return;
  socket?.close();
  const url = state.url;
  setState({ status: 'connecting', lastError: null });
  log.info('connecting', { url });
  let ws: WebSocket;
  try {
    ws = new WebSocket(url);
  } catch (error) {
    log.warn('cannot open socket', { url, error });
    setState({ status: 'error', lastError: String(error) });
    scheduleRetry();
    return;
  }
  socket = ws;
  ws.onopen = () => {
    if (socket !== ws) return;
    backoff = 1000;
    setState({ status: 'connected', connectedAt: Date.now(), lastError: null });
    send({ type: 'hello', ...deviceInfo() });
    log.info('connected', { url });
  };
  ws.onmessage = (event) => {
    if (socket === ws) void handleMessage(event.data);
  };
  ws.onerror = (event) => {
    if (socket !== ws) return;
    const message = (event as unknown as { message?: string }).message ?? 'connection error';
    setState({ status: 'error', lastError: message });
  };
  ws.onclose = (event) => {
    if (socket !== ws) return;
    socket = null;
    log.info('disconnected', { code: event.code, reason: event.reason });
    setState({ status: enabled && state.status === 'error' ? 'error' : 'disconnected', connectedAt: null });
    scheduleRetry();
  };
}

function stopSocket() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  const ws = socket;
  socket = null;
  ws?.close();
}

export const devSocket = {
  /** Connects (and keeps reconnecting with backoff) until disconnect() is called. */
  connect(url?: string) {
    const target = (url ?? state.url).trim();
    if (!/^wss?:\/\//i.test(target)) {
      setState({ status: 'error', lastError: 'URL must start with ws:// or wss://' });
      log.warn('invalid server url', { url: target });
      return;
    }
    stopSocket();
    enabled = true;
    backoff = 1000;
    setState({ url: target });
    void SecureStore.setItemAsync(URL_KEY, target).catch((error) => log.warn('url not saved', error));
    open();
  },

  disconnect() {
    log.info('disconnect requested');
    enabled = false;
    stopSocket();
    setState({ status: 'disconnected', connectedAt: null, lastError: null });
  },

  setUrl(url: string) {
    setState({ url });
  },

  setAutoConnect(on: boolean) {
    setState({ autoConnect: on });
    log.info('auto-connect changed', { on });
    void SecureStore.setItemAsync(AUTO_KEY, on ? '1' : '0').catch((error) => log.warn('auto-connect not saved', error));
  },

  getState: () => state,

  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },

  /** Restores saved settings, starts streaming logs/events and auto-connects when enabled. Safe to call twice. */
  async init(options: { getRoute?: () => string | null } = {}) {
    if (options.getRoute) getRoute = options.getRoute;
    if (initialised) return;
    initialised = true;
    onLog((entry: LogEntry) => send({ type: 'log', ...entry }));
    onDevEvent((event: DevEvent) => send({ type: 'event', ...event }));
    try {
      const [url, auto] = await Promise.all([SecureStore.getItemAsync(URL_KEY), SecureStore.getItemAsync(AUTO_KEY)]);
      const autoConnect = auto === null ? !!process.env.EXPO_PUBLIC_DEV_SERVER_URL : auto === '1';
      setState({ url: url || DEFAULT_DEV_URL, autoConnect });
      if (autoConnect) devSocket.connect();
    } catch (error) {
      log.warn('dev settings not loaded', error);
    }
  },
};

export function useDevSocket(): DevSocketState {
  return useSyncExternalStore(devSocket.subscribe, devSocket.getState, devSocket.getState);
}
