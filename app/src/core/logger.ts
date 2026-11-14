export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

export interface LogEntry {
  ts: number;
  level: LogLevel;
  tag: string;
  msg: string;
  data?: unknown;
}

const LEVELS: LogLevel[] = ['debug', 'info', 'warn', 'error'];
const BUFFER_SIZE = 500;
const MAX_STRING = 300;
const MAX_DEPTH = 5;
const SECRET_KEY = /token|authorization|secret|password|bearer|cookie/i;

const buffer: LogEntry[] = [];
const listeners = new Set<(entry: LogEntry) => void>();

/**
 * Makes log data safe to keep and send: Errors become plain objects, secrets are redacted,
 * long strings (base64 photos, audio) are truncated and cycles are cut.
 */
export function sanitize(value: unknown, depth = 0, seen: WeakSet<object> = new WeakSet()): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === 'string') return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…(${value.length} chars)` : value;
  if (typeof value === 'number' || typeof value === 'boolean') return value;
  if (typeof value === 'bigint') return value.toString();
  if (typeof value === 'function') return '[function]';
  if (typeof value !== 'object') return String(value);
  if (value instanceof Error) {
    const extra: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value)) extra[key] = SECRET_KEY.test(key) ? '[redacted]' : sanitize(item, depth + 1, seen);
    return { name: value.name, message: value.message, ...extra, stack: value.stack?.split('\n').slice(0, 6).join('\n') };
  }
  if (value instanceof ArrayBuffer) return `[ArrayBuffer ${value.byteLength} bytes]`;
  if (ArrayBuffer.isView(value)) return `[${value.constructor.name} ${value.byteLength} bytes]`;
  if (seen.has(value)) return '[circular]';
  if (depth >= MAX_DEPTH) return '[…]';
  seen.add(value);
  if (Array.isArray(value)) {
    const items = value.slice(0, 50).map((item) => sanitize(item, depth + 1, seen));
    return value.length > 50 ? [...items, `…(${value.length - 50} more)`] : items;
  }
  const out: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    out[key] = SECRET_KEY.test(key) ? '[redacted]' : sanitize(item, depth + 1, seen);
  }
  return out;
}

function record(entry: LogEntry) {
  buffer.push(entry);
  if (buffer.length > BUFFER_SIZE) buffer.splice(0, buffer.length - BUFFER_SIZE);
  listeners.forEach((listener) => {
    try {
      listener(entry);
    } catch {
      // A broken listener must never break logging.
    }
  });
}

/** Subscribes to every log line (used by the dev socket and the dev recorder). */
export function onLog(listener: (entry: LogEntry) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Recent log lines from the in-memory ring buffer, oldest first. */
export function recentLogs(filter: { limit?: number; level?: LogLevel; tag?: string; since?: number } = {}): LogEntry[] {
  const minLevel = filter.level ? LEVELS.indexOf(filter.level) : 0;
  const matches = buffer.filter(
    (entry) =>
      LEVELS.indexOf(entry.level) >= minLevel && (!filter.tag || entry.tag === filter.tag) && (!filter.since || entry.ts > filter.since),
  );
  return matches.slice(-Math.max(1, filter.limit ?? 100));
}

export function clearLogs() {
  buffer.length = 0;
}

/**
 * Scoped logger: `createLogger('photo').info('photo kept', { uri })`.
 * Lines go to the console, a 500-line ring buffer and (when connected) the dev socket.
 */
export function createLogger(scope: string) {
  const write = (level: LogLevel) => (message: string, data?: unknown) => {
    const entry: LogEntry = { ts: Date.now(), level, tag: scope, msg: message };
    if (data !== undefined) entry.data = sanitize(data);
    record(entry);
    if (!__DEV__ && level === 'debug') return;
    const line = `[${level}] [${scope}] ${message}`;
    // console.error would open the red LogBox for errors we already handle, so errors go to warn.
    const sink = level === 'error' || level === 'warn' ? console.warn : console.log;
    if (entry.data === undefined) sink(line);
    else sink(line, entry.data);
  };
  return { debug: write('debug'), info: write('info'), warn: write('warn'), error: write('error') };
}

export type Logger = ReturnType<typeof createLogger>;
