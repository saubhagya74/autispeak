import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { Alert, type AlertButton } from 'react-native';

import { createLogger, onLog, recentLogs, type LogEntry, type LogLevel } from '../logger';

/**
 * Dev-control registry: every page, control and navigation action registers here, and a single
 * `dispatch(action, args)` (driven by the dev socket) runs them. Built-ins live in a `switch`;
 * anything else falls through to the actions registered by mounted pages.
 */

const log = createLogger('dev');

export type DevArgs = Record<string, unknown>;
export type DevControlKind = 'button' | 'input' | 'toggle' | 'option' | 'card' | 'tab' | 'chip' | 'item';

export interface DevControlSpec {
  kind: DevControlKind;
  label?: string;
  onPress?: () => unknown;
  onLongPress?: () => unknown;
  onChangeText?: (text: string) => unknown;
  disabled?: boolean;
  /** Current value (input text, toggle state, selected option…). */
  value?: unknown;
}

export interface DevActionSpec {
  description?: string;
  /** Human-readable argument hint, e.g. `{ id: string }`. */
  args?: string;
  run: (args: DevArgs) => unknown;
}

export type DevAction = DevActionSpec | ((args: DevArgs) => unknown);

export interface DevPageSpec {
  /** Short keys are prefixed with the page name (`addCard` → `board.addCard`); keys with a dot are used as-is. */
  actions: Record<string, DevAction>;
  /** Plain data only (no functions): what the page currently shows. */
  getState?: () => unknown;
}

export interface DevNavigator {
  current(): { name: string; params?: unknown } | null;
  routes(): string[];
  navigate(route: string, params?: unknown): void;
  back(): boolean;
}

export type DevResult = { ok: true; data: unknown; ms: number } | { ok: false; error: string; ms: number };

export interface DevEvent {
  ts: number;
  kind: 'ui' | 'nav' | 'cmd' | 'alert' | 'log' | 'error';
  [key: string]: unknown;
}

export interface PendingAlert {
  title: string;
  message?: string;
  buttons: { text: string; style?: string }[];
  ts: number;
}

export class DevError extends Error {}

const BUILTINS: { name: string; args?: string; description: string }[] = [
  { name: 'dev.ping', description: 'Health check, returns { pong, ts }' },
  { name: 'dev.list', description: 'Current route, every action (with args) and every mounted UI control' },
  { name: 'dev.state', description: 'Current route plus getState() of every mounted page' },
  { name: 'dev.logs', args: '{ limit?: number, level?: debug|info|warn|error, tag?: string, since?: number }', description: 'Recent ring-buffer logs' },
  { name: 'dev.record', args: '{ on: boolean }', description: 'Start/stop recording logs, UI events, navigation and command results; on:false returns the trace' },
  { name: 'dev.record.get', description: 'The current recording trace without stopping' },
  { name: 'dev.wait', args: '{ ms: number }', description: 'Sleep (max 30 s)' },
  { name: 'dev.waitFor', args: '{ route?: string, control?: string, timeoutMs?: number }', description: 'Wait until a route is active and/or a control is mounted' },
  { name: 'nav.go', args: '{ route: string, params?: object }', description: 'Navigate to a route' },
  { name: 'nav.back', description: 'Go back' },
  { name: 'nav.route', description: 'Current route and params' },
  { name: 'ui.press', args: '{ id: string, index?: number }', description: 'Press a control (button, card, tab, option, toggle…)' },
  { name: 'ui.longPress', args: '{ id: string, index?: number }', description: 'Long-press a control' },
  { name: 'ui.input', args: '{ id: string, text: string }', description: 'Type text into an input (replaces its value)' },
  { name: 'ui.alert', args: '{ button?: string | number }', description: 'Answer the alert/confirm dialog opened by the last command' },
];

// ---------------------------------------------------------------------------------------------
// Registrations

let nextToken = 1;
const controls = new Map<string, { token: number; get: () => DevControlSpec }[]>();
const pages = new Map<number, { name: string; get: () => DevPageSpec }>();
let navigator: DevNavigator | null = null;

export function registerControl(id: string, get: () => DevControlSpec): () => void {
  const token = nextToken++;
  const list = controls.get(id) ?? [];
  list.push({ token, get });
  controls.set(id, list);
  return () => {
    const remaining = (controls.get(id) ?? []).filter((entry) => entry.token !== token);
    if (remaining.length) controls.set(id, remaining);
    else controls.delete(id);
  };
}

export function registerPage(name: string, get: () => DevPageSpec): () => void {
  const token = nextToken++;
  pages.set(token, { name, get });
  log.debug('page mounted', { page: name });
  return () => {
    pages.delete(token);
    log.debug('page unmounted', { page: name });
  };
}

export function registerNavigator(nav: DevNavigator) {
  navigator = nav;
}

// ---------------------------------------------------------------------------------------------
// Events, recording and the small store the Developer page renders

const eventListeners = new Set<(event: DevEvent) => void>();
const storeListeners = new Set<() => void>();
const MAX_TRACE = 5000;
let recording: { startedAt: number; events: DevEvent[] } | null = null;
let stopLogCapture: (() => void) | null = null;
let pendingAlert: PendingAlert | null = null;
let pendingButtons: AlertButton[] = [];
let snapshot = { recording: false, recordedEvents: 0, pendingAlert: null as PendingAlert | null };

function emitStore() {
  snapshot = { recording: !!recording, recordedEvents: recording?.events.length ?? 0, pendingAlert };
  storeListeners.forEach((listener) => listener());
}

let countTimer: ReturnType<typeof setTimeout> | null = null;

function trace(event: DevEvent) {
  if (!recording) return;
  recording.events.push(event);
  if (recording.events.length > MAX_TRACE) recording.events.splice(0, recording.events.length - MAX_TRACE);
  // The live event count is refreshed at most once a second (events can arrive while React renders).
  countTimer ??= setTimeout(() => {
    countTimer = null;
    emitStore();
  }, 1000);
}

/** Records a UI/navigation/command event and forwards it to the dev socket. */
export function devEvent(kind: DevEvent['kind'], data: Record<string, unknown>) {
  const event: DevEvent = { ts: Date.now(), kind, ...data };
  trace(event);
  eventListeners.forEach((listener) => listener(event));
}

export function onDevEvent(listener: (event: DevEvent) => void): () => void {
  eventListeners.add(listener);
  return () => {
    eventListeners.delete(listener);
  };
}

/** Called by shared components when a real finger presses a control. */
export function devTouched(id: string, action: 'press' | 'longPress' | 'input' = 'press') {
  devEvent('ui', { action, id, source: 'touch' });
}

/** Called by the navigation container on every route change. */
export function devRouteChanged(route: string, params?: unknown) {
  log.info('route changed', { route, params });
  devEvent('nav', { route, params });
}

function startRecording() {
  stopLogCapture?.();
  recording = { startedAt: Date.now(), events: [] };
  stopLogCapture = onLog((entry: LogEntry) => trace({ ...entry, kind: 'log' }));
  log.info('recording started');
  emitStore();
  return { recording: true, startedAt: recording.startedAt };
}

function stopRecording() {
  log.info('recording stopped');
  const finished = recording;
  stopLogCapture?.();
  stopLogCapture = null;
  recording = null;
  emitStore();
  if (!finished) return { recording: false, events: [] };
  return { recording: false, startedAt: finished.startedAt, stoppedAt: Date.now(), count: finished.events.length, events: finished.events };
}

export function getDevSnapshot() {
  return snapshot;
}

export function subscribeDev(listener: () => void): () => void {
  storeListeners.add(listener);
  return () => {
    storeListeners.delete(listener);
  };
}

export function useDevSnapshot() {
  return useSyncExternalStore(subscribeDev, getDevSnapshot, getDevSnapshot);
}

export function setRecording(on: boolean) {
  return on ? startRecording() : stopRecording();
}

// ---------------------------------------------------------------------------------------------
// Alert capture: alerts opened while a dev command runs are held (not shown) so `ui.alert` can answer them.

let capturing = 0;
/** Alerts opened shortly after a command (fire-and-forget handlers) are captured too. */
let captureUntil = 0;
const CAPTURE_GRACE_MS = 3000;
let alertHookInstalled = false;

const isCapturing = () => capturing > 0 || Date.now() < captureUntil;

export function installAlertHook() {
  if (alertHookInstalled) return;
  alertHookInstalled = true;
  const original = Alert.alert.bind(Alert);
  Alert.alert = (title, message, buttons, options) => {
    const shown = (buttons?.length ? buttons : [{ text: 'OK' }]).map((button) => ({ text: button.text ?? 'OK', style: button.style }));
    log.info('alert', { title, message, buttons: shown.map((b) => b.text), captured: isCapturing() });
    devEvent('alert', { title, message, buttons: shown });
    if (isCapturing()) {
      pendingAlert = { title: title ?? '', message: message ?? undefined, buttons: shown, ts: Date.now() };
      pendingButtons = buttons?.length ? buttons : [{ text: 'OK' }];
      emitStore();
      return;
    }
    original(title, message, buttons, options);
  };
}

async function answerAlert(args: DevArgs) {
  if (!pendingAlert) throw new DevError('No pending alert. Alerts are captured only when opened by a dev command.');
  const choice = args.button;
  let index = pendingButtons.length === 1 ? 0 : -1;
  if (typeof choice === 'number') index = choice;
  else if (typeof choice === 'string') index = pendingButtons.findIndex((b) => (b.text ?? '').toLowerCase() === choice.toLowerCase());
  const button = pendingButtons[index];
  if (!button) throw new DevError(`Choose a button: ${pendingAlert.buttons.map((b, i) => `${i}="${b.text}"`).join(', ')}`);
  const answered = pendingAlert;
  pendingAlert = null;
  pendingButtons = [];
  emitStore();
  devEvent('ui', { action: 'alert', button: button.text, title: answered.title, source: 'dev' });
  await button.onPress?.();
  return { pressed: button.text ?? 'OK', title: answered.title, nextAlert: pendingAlert };
}

// ---------------------------------------------------------------------------------------------
// Argument helpers for page actions

export const arg = {
  str(args: DevArgs, key: string): string {
    const value = args[key];
    if (typeof value !== 'string') throw new DevError(`"${key}" (string) is required`);
    return value;
  },
  optStr(args: DevArgs, key: string): string | undefined {
    const value = args[key];
    return typeof value === 'string' ? value : undefined;
  },
  num(args: DevArgs, key: string, fallback?: number): number {
    const value = args[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
    if (fallback !== undefined) return fallback;
    throw new DevError(`"${key}" (number) is required`);
  },
  bool(args: DevArgs, key: string, fallback?: boolean): boolean {
    const value = args[key];
    if (typeof value === 'boolean') return value;
    if (value === 'true' || value === 'false') return value === 'true';
    if (fallback !== undefined) return fallback;
    throw new DevError(`"${key}" (boolean) is required`);
  },
};

// ---------------------------------------------------------------------------------------------
// Lookups

function pageActions(): { name: string; page: string; spec: DevActionSpec }[] {
  const out: { name: string; page: string; spec: DevActionSpec }[] = [];
  for (const { name: page, get } of pages.values()) {
    for (const [key, action] of Object.entries(get().actions)) {
      const name = key.includes('.') ? key : `${page}.${key}`;
      out.push({ name, page, spec: typeof action === 'function' ? { run: action } : action });
    }
  }
  return out;
}

function findControl(id: string, index?: number): DevControlSpec {
  const list = controls.get(id);
  if (!list?.length) {
    const close = [...controls.keys()].filter((key) => key.includes(id) || id.includes(key)).slice(0, 15);
    throw new DevError(`No control "${id}" is mounted.${close.length ? ` Similar: ${close.join(', ')}` : ' Use dev.list to see controls.'}`);
  }
  // Without an index, take the newest mount: it belongs to the screen on top of the stack.
  const entry = (index === undefined ? undefined : list[index]) ?? list[list.length - 1];
  return entry.get();
}

function listControls() {
  return [...controls.entries()].map(([id, list]) => {
    const spec = list[list.length - 1].get();
    return {
      id,
      kind: spec.kind,
      label: spec.label,
      enabled: !spec.disabled,
      ...(spec.value !== undefined ? { value: spec.value } : {}),
      ...(list.length > 1 ? { count: list.length } : {}),
    };
  });
}

function currentRoute() {
  return navigator?.current() ?? null;
}

function pageStates() {
  const states: Record<string, unknown> = {};
  // Newest first, so the plain key is the instance on top of the stack and older ones get #2, #3...
  for (const { name, get } of [...pages.values()].reverse()) {
    const key = name in states ? `${name}#${Object.keys(states).filter((k) => k === name || k.startsWith(`${name}#`)).length + 1}` : name;
    try {
      states[key] = get().getState?.() ?? null;
    } catch (error) {
      states[key] = { error: String(error) };
    }
  }
  return states;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function waitFor(args: DevArgs) {
  const route = arg.optStr(args, 'route');
  const control = arg.optStr(args, 'control');
  const timeoutMs = Math.min(arg.num(args, 'timeoutMs', 5000), 60000);
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const routeOk = !route || currentRoute()?.name === route;
    const controlOk = !control || controls.has(control);
    if (routeOk && controlOk) return { route: currentRoute(), waitedMs: Date.now() - started };
    await sleep(100);
  }
  throw new DevError(`Timed out after ${timeoutMs} ms waiting for ${[route && `route ${route}`, control && `control ${control}`].filter(Boolean).join(' and ')}`);
}

async function press(args: DevArgs, mode: 'press' | 'longPress') {
  const id = arg.str(args, 'id');
  const control = findControl(id, typeof args.index === 'number' ? args.index : undefined);
  if (control.disabled) throw new DevError(`Control "${id}" is disabled`);
  const handler = mode === 'press' ? control.onPress : control.onLongPress;
  if (!handler) throw new DevError(`Control "${id}" (${control.kind}) has no ${mode} handler`);
  devEvent('ui', { action: mode, id, source: 'dev' });
  await handler();
  return { [mode === 'press' ? 'pressed' : 'longPressed']: id, label: control.label, alert: pendingAlert };
}

function input(args: DevArgs) {
  const id = arg.str(args, 'id');
  const text = arg.str(args, 'text');
  const control = findControl(id, typeof args.index === 'number' ? args.index : undefined);
  if (!control.onChangeText) throw new DevError(`Control "${id}" (${control.kind}) is not a text input`);
  if (control.disabled) throw new DevError(`Control "${id}" is disabled`);
  devEvent('ui', { action: 'input', id, length: text.length, source: 'dev' });
  control.onChangeText(text);
  return { input: id, text };
}

function navigate(args: DevArgs) {
  if (!navigator) throw new DevError('Navigation is not ready');
  const route = arg.str(args, 'route');
  const routes = navigator.routes();
  const match = routes.find((name) => name.toLowerCase() === route.toLowerCase());
  if (!match) throw new DevError(`Unknown route "${route}". Routes: ${routes.join(', ')}`);
  navigator.navigate(match, args.params);
  return { route: match };
}

// ---------------------------------------------------------------------------------------------
// Dispatcher

async function run(action: string, args: DevArgs): Promise<unknown> {
  switch (action) {
    case 'dev.ping':
      return { pong: true, ts: Date.now() };
    case 'dev.list':
      return {
        route: currentRoute(),
        routes: navigator?.routes() ?? [],
        builtins: BUILTINS,
        actions: pageActions().map(({ name, page, spec }) => ({ name, page, args: spec.args, description: spec.description })),
        controls: listControls(),
        pendingAlert,
      };
    case 'dev.state':
      return { route: currentRoute(), recording: !!recording, pendingAlert, pages: pageStates() };
    case 'dev.logs':
      return recentLogs({
        limit: arg.num(args, 'limit', 100),
        level: arg.optStr(args, 'level') as LogLevel | undefined,
        tag: arg.optStr(args, 'tag'),
        since: arg.num(args, 'since', 0) || undefined,
      });
    case 'dev.record':
      return setRecording(arg.bool(args, 'on'));
    case 'dev.record.get':
      return recording ? { recording: true, startedAt: recording.startedAt, count: recording.events.length, events: recording.events } : { recording: false, events: [] };
    case 'dev.wait': {
      const ms = Math.min(arg.num(args, 'ms', 500), 30000);
      await sleep(ms);
      return { waited: ms };
    }
    case 'dev.waitFor':
      return waitFor(args);
    case 'nav.go':
      return navigate(args);
    case 'nav.back':
      if (!navigator) throw new DevError('Navigation is not ready');
      return { wentBack: navigator.back(), route: currentRoute() };
    case 'nav.route':
      return currentRoute();
    case 'ui.press':
      return press(args, 'press');
    case 'ui.longPress':
      return press(args, 'longPress');
    case 'ui.input':
      return input(args);
    case 'ui.alert':
      return answerAlert(args);
    default: {
      const actions = pageActions();
      // Last registered wins, so the top-most screen handles shared names.
      const found = [...actions].reverse().find((candidate) => candidate.name === action);
      if (!found) {
        const valid = [...BUILTINS.map((b) => b.name), ...actions.map((a) => a.name)];
        throw new DevError(`Unknown action "${action}". Valid actions: ${valid.join(', ')}`);
      }
      return found.spec.run(args);
    }
  }
}

/** Runs one command. Never throws: failures come back as `{ ok: false, error }`. */
export async function dispatch(action: string, rawArgs?: unknown): Promise<DevResult> {
  const started = Date.now();
  const args: DevArgs = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs) ? (rawArgs as DevArgs) : {};
  capturing++;
  try {
    const data = (await run(action, args)) ?? null;
    const ms = Date.now() - started;
    if (action !== 'dev.logs' && action !== 'dev.record.get' && action !== 'dev.record') devEvent('cmd', { action, args, ok: true, ms });
    log.debug('command done', { action, ms });
    return { ok: true, data, ms };
  } catch (error) {
    const ms = Date.now() - started;
    const message = error instanceof Error ? error.message : String(error);
    devEvent('cmd', { action, args, ok: false, error: message, ms });
    if (error instanceof DevError) log.info('command rejected', { action, error: message });
    else log.warn('command failed', { action, error });
    return { ok: false, error: message, ms };
  } finally {
    capturing--;
    captureUntil = Date.now() + CAPTURE_GRACE_MS;
  }
}

// ---------------------------------------------------------------------------------------------
// Hooks

/** Makes a control pressable/typeable over the dev socket while it is mounted. */
export function useDevControl(id: string | undefined, spec: DevControlSpec) {
  const ref = useRef(spec);
  useLayoutEffect(() => {
    ref.current = spec;
  });
  useEffect(() => {
    if (!id) return;
    return registerControl(id, () => ref.current);
  }, [id]);
}

/** Registers a page's dev actions and state snapshot while it is mounted. */
export function useDevPage(name: string, spec: DevPageSpec) {
  const ref = useRef(spec);
  useLayoutEffect(() => {
    ref.current = spec;
  });
  useEffect(() => registerPage(name, () => ref.current), [name]);
}

/** Stable dev id from a label: "Make a sentence" → "make-a-sentence". */
export function devSlug(text: string): string {
  return (
    text
      .trim()
      .toLowerCase()
      .replace(/[\s_/]+/g, '-')
      .replace(/[!-,.:-@[-^`{-~]/g, '')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'control'
  );
}
