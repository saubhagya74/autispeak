#!/usr/bin/env node
// Dev proxy: apps connect over WebSocket (/ws); tools and agents send commands over HTTP.
// Protocol: see README.md. Node 22+, single dependency: ws.
import { appendFile, mkdir } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const HERE = dirname(fileURLToPath(import.meta.url));
const LEVELS = ['debug', 'info', 'warn', 'error'];
const MAX_BUFFER = 5000;
const DEFAULT_TIMEOUT_MS = 15000;

const color = {
  dim: (s) => `\x1b[2m${s}\x1b[0m`,
  red: (s) => `\x1b[31m${s}\x1b[0m`,
  green: (s) => `\x1b[32m${s}\x1b[0m`,
  yellow: (s) => `\x1b[33m${s}\x1b[0m`,
  blue: (s) => `\x1b[34m${s}\x1b[0m`,
  magenta: (s) => `\x1b[35m${s}\x1b[0m`,
  cyan: (s) => `\x1b[36m${s}\x1b[0m`,
};
const LEVEL_COLOR = { debug: color.dim, info: color.cyan, warn: color.yellow, error: color.red };

const short = (value, max = 400) => {
  if (value === undefined) return '';
  const text = typeof value === 'string' ? value : JSON.stringify(value);
  return text.length > max ? `${text.slice(0, max)}…` : text;
};

export function startServer({
  port = Number(process.env.PORT ?? 8787),
  host = process.env.HOST ?? '0.0.0.0',
  logDir = process.env.LOG_DIR ?? join(HERE, 'logs'),
  quiet = process.env.QUIET === '1',
} = {}) {
  const clients = new Map(); // id -> { id, ws, hello, connectedAt, lastSeen, remote }
  const pending = new Map(); // cmd id -> { resolve, timer, client }
  const logs = [];
  const events = [];
  let nextClient = 1;
  let nextCmd = 1;
  let latestClient = null;
  let writeQueue = mkdir(logDir, { recursive: true }).catch(() => undefined);

  const print = (line) => {
    if (!quiet) console.log(`${color.dim(new Date().toLocaleTimeString())} ${line}`);
  };

  const persist = (record) => {
    const line = `${JSON.stringify({ at: Date.now(), ...record })}\n`;
    const file = join(logDir, `${new Date().toISOString().slice(0, 10)}.jsonl`);
    writeQueue = writeQueue.then(() => appendFile(file, line)).catch(() => undefined);
  };

  const push = (buffer, item) => {
    buffer.push(item);
    if (buffer.length > MAX_BUFFER) buffer.splice(0, buffer.length - MAX_BUFFER);
  };

  const clientInfo = (c) => ({
    id: c.id,
    connectedAt: c.connectedAt,
    lastSeen: c.lastSeen,
    remote: c.remote,
    latest: c.id === latestClient,
    ...c.hello,
  });

  const pickClient = (wanted) => {
    if (wanted !== undefined && wanted !== null && wanted !== '') {
      const found = clients.get(String(wanted)) ?? [...clients.values()].find((c) => c.hello?.app === wanted);
      if (!found) throw httpError(404, `No client "${wanted}". Connected: ${[...clients.keys()].join(', ') || 'none'}`);
      return found;
    }
    const latest = clients.get(latestClient) ?? [...clients.values()].at(-1);
    if (!latest) throw httpError(503, 'No app connected. Open the Developer page in the app and press Connect.');
    return latest;
  };

  /** Sends a command to an app and resolves with its result (never rejects). */
  const sendCommand = (client, action, args = {}, timeoutMs = DEFAULT_TIMEOUT_MS) =>
    new Promise((resolve) => {
      const id = String(nextCmd++);
      const started = Date.now();
      const timer = setTimeout(() => {
        pending.delete(id);
        print(color.red(`✗ ${action} timed out after ${timeoutMs} ms`));
        resolve({ id, action, ok: false, error: `Timed out after ${timeoutMs} ms`, timeout: true, ms: Date.now() - started });
      }, timeoutMs);
      pending.set(id, {
        client: client.id,
        timer,
        resolve: (result) => {
          clearTimeout(timer);
          pending.delete(id);
          resolve({ id, action, ...result });
        },
      });
      const message = { type: 'cmd', id, action, args };
      persist({ dir: 'out', client: client.id, ...message });
      print(`${color.magenta('→')} ${color.blue(`[${client.id}]`)} ${action} ${color.dim(short(args, 200))}`);
      client.ws.send(JSON.stringify(message));
    });

  const onAppMessage = (client, raw) => {
    let message;
    try {
      message = JSON.parse(String(raw));
    } catch {
      print(color.red(`[${client.id}] bad JSON: ${short(String(raw), 200)}`));
      return;
    }
    client.lastSeen = Date.now();
    persist({ dir: 'in', client: client.id, ...message });
    switch (message.type) {
      case 'hello':
        client.hello = { ...message, type: undefined };
        latestClient = client.id;
        print(color.green(`● [${client.id}] hello ${message.app ?? '?'} ${message.version ?? ''} ${message.platform ?? ''} ${message.model ?? ''}`));
        break;
      case 'log': {
        const entry = { client: client.id, ts: message.ts ?? Date.now(), level: message.level ?? 'info', tag: message.tag ?? '', msg: message.msg ?? '', data: message.data };
        push(logs, entry);
        const paint = LEVEL_COLOR[entry.level] ?? ((s) => s);
        print(`${color.blue(`[${client.id}]`)} ${paint(entry.level.toUpperCase().padEnd(5))} ${color.dim(`[${entry.tag}]`)} ${entry.msg} ${color.dim(short(entry.data))}`);
        break;
      }
      case 'event': {
        const event = { client: client.id, ...message, type: undefined, ts: message.ts ?? Date.now() };
        push(events, event);
        print(`${color.blue(`[${client.id}]`)} ${color.yellow('◆')} ${message.kind} ${color.dim(short({ ...message, type: undefined, kind: undefined, ts: undefined }, 200))}`);
        break;
      }
      case 'result': {
        const waiting = pending.get(String(message.id));
        const mark = message.ok ? color.green('✓') : color.red('✗');
        print(`${mark} ${color.blue(`[${client.id}]`)} #${message.id} ${message.ms ?? '?'} ms ${color.dim(short(message.ok ? message.data : message.error, 300))}`);
        waiting?.resolve({ ok: !!message.ok, data: message.data, error: message.error, ms: message.ms });
        break;
      }
      case 'pong':
        break;
      default:
        print(color.dim(`[${client.id}] ${short(message, 300)}`));
    }
  };

  const wss = new WebSocketServer({ noServer: true });
  wss.on('connection', (ws, req) => {
    const id = String(nextClient++);
    const client = { id, ws, hello: null, connectedAt: Date.now(), lastSeen: Date.now(), remote: req.socket.remoteAddress, alive: true };
    clients.set(id, client);
    latestClient = id;
    print(color.green(`+ [${id}] app connected from ${client.remote}`));
    persist({ dir: 'sys', client: id, type: 'connect', remote: client.remote });
    ws.on('pong', () => {
      client.alive = true;
    });
    ws.on('message', (raw) => onAppMessage(client, raw));
    ws.on('close', () => {
      clients.delete(id);
      if (latestClient === id) latestClient = [...clients.keys()].at(-1) ?? null;
      print(color.yellow(`- [${id}] app disconnected`));
      persist({ dir: 'sys', client: id, type: 'disconnect' });
      for (const [cmdId, waiting] of pending) {
        if (waiting.client === id) waiting.resolve({ ok: false, error: 'App disconnected before replying', ms: 0, cmd: cmdId });
      }
    });
    ws.on('error', (error) => print(color.red(`[${id}] socket error: ${error.message}`)));
  });

  const heartbeat = setInterval(() => {
    for (const client of clients.values()) {
      if (!client.alive) {
        client.ws.terminate();
        continue;
      }
      client.alive = false;
      client.ws.ping();
    }
  }, 20000);

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    const reply = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify(body, null, 2));
    };
    try {
      const route = `${req.method} ${url.pathname}`;
      switch (route) {
        case 'GET /':
        case 'GET /health':
          return reply(200, {
            ok: true,
            clients: clients.size,
            endpoints: ['GET /clients', 'POST /cmd', 'POST /batch', 'GET /logs', 'GET /events', 'WS /ws'],
          });
        case 'GET /clients':
          return reply(200, { clients: [...clients.values()].map(clientInfo) });
        case 'GET /logs': {
          const since = Number(url.searchParams.get('since') ?? 0);
          const level = url.searchParams.get('level');
          const tag = url.searchParams.get('tag');
          const client = url.searchParams.get('client');
          const limit = Number(url.searchParams.get('limit') ?? 200);
          const min = level ? LEVELS.indexOf(level) : 0;
          const found = logs.filter(
            (e) => e.ts > since && LEVELS.indexOf(e.level) >= min && (!tag || e.tag === tag) && (!client || e.client === client),
          );
          return reply(200, { logs: found.slice(-limit), total: found.length, now: Date.now() });
        }
        case 'GET /events': {
          const since = Number(url.searchParams.get('since') ?? 0);
          const kind = url.searchParams.get('kind');
          const limit = Number(url.searchParams.get('limit') ?? 200);
          const found = events.filter((e) => e.ts > since && (!kind || e.kind === kind));
          return reply(200, { events: found.slice(-limit), total: found.length, now: Date.now() });
        }
        case 'POST /cmd': {
          const body = await readJson(req);
          if (typeof body.action !== 'string' || !body.action) throw httpError(400, '"action" (string) is required');
          const client = pickClient(body.client);
          const result = await sendCommand(client, body.action, body.args ?? {}, Number(body.timeoutMs ?? DEFAULT_TIMEOUT_MS));
          return reply(result.timeout ? 504 : 200, { client: client.id, ...result });
        }
        case 'POST /batch': {
          const body = await readJson(req);
          if (!Array.isArray(body.steps)) throw httpError(400, '"steps" (array of {action, args?, delayMs?}) is required');
          const client = pickClient(body.client);
          const results = [];
          for (const step of body.steps) {
            if (typeof step?.action !== 'string') throw httpError(400, 'Every step needs an "action"');
            const result = await sendCommand(client, step.action, step.args ?? {}, Number(step.timeoutMs ?? body.timeoutMs ?? DEFAULT_TIMEOUT_MS));
            results.push(result);
            if (!result.ok) break;
            if (step.delayMs) await new Promise((r) => setTimeout(r, Number(step.delayMs)));
          }
          const ok = results.length === body.steps.length && results.every((r) => r.ok);
          return reply(results.at(-1)?.timeout ? 504 : 200, { client: client.id, ok, completed: results.filter((r) => r.ok).length, results });
        }
        default:
          throw httpError(404, `Unknown endpoint ${route}`);
      }
    } catch (error) {
      reply(error.status ?? 500, { ok: false, error: error.message });
    }
  });

  server.on('upgrade', (req, socket, head) => {
    const { pathname } = new URL(req.url ?? '/', 'http://localhost');
    if (pathname !== '/ws') {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  const ready = new Promise((resolve) => {
    server.listen(port, host, () => {
      const actual = server.address().port;
      print(color.green(`dev server listening on http://${host}:${actual} (apps: ws://<this-computer>:${actual}/ws)`));
      resolve(actual);
    });
  });

  const close = async () => {
    clearInterval(heartbeat);
    for (const client of clients.values()) client.ws.terminate();
    wss.close();
    await new Promise((r) => server.close(() => r()));
    await writeQueue;
  };

  return { ready, close, server };
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    throw httpError(400, 'Body must be JSON');
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { ready, close } = startServer();
  const port = await ready;
  console.log(`LISTENING ${port}`);
  const stop = () => close().then(() => process.exit(0));
  process.on('SIGINT', stop);
  process.on('SIGTERM', stop);
}
