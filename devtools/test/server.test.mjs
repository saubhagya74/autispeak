import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import WebSocket from 'ws';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const LOG_DIR = join(ROOT, 'logs', 'test-run');
let server;
let base;
let app;

/** A fake app: says hello, streams a log and answers commands like the real dev socket. */
function fakeApp(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    ws.on('error', reject);
    ws.on('open', () => {
      ws.send(JSON.stringify({ type: 'hello', app: 'fake', version: '1.0.0', platform: 'test', model: 'node' }));
      ws.send(JSON.stringify({ type: 'log', ts: Date.now(), level: 'warn', tag: 'api', msg: 'request failed', data: { status: 500 } }));
      ws.send(JSON.stringify({ type: 'event', ts: Date.now(), kind: 'nav', route: 'Board' }));
      resolve(ws);
    });
    ws.on('message', (raw) => {
      const msg = JSON.parse(String(raw));
      if (msg.type !== 'cmd') return;
      const reply = (body) => ws.send(JSON.stringify({ type: 'result', id: msg.id, ms: 1, ...body }));
      if (msg.action === 'dev.ping') reply({ ok: true, data: { pong: true } });
      else if (msg.action === 'echo') reply({ ok: true, data: msg.args });
      else if (msg.action === 'slow') return; // never answers
      else reply({ ok: false, error: `Unknown action "${msg.action}"` });
    });
  });
}

const post = async (path, body) => {
  const res = await fetch(`${base}${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: res.status, json: await res.json() };
};
const get = async (path) => (await fetch(`${base}${path}`)).json();

before(async () => {
  server = spawn(process.execPath, [join(ROOT, 'server.mjs')], { env: { ...process.env, PORT: '0', HOST: '127.0.0.1', LOG_DIR, QUIET: '1' } });
  const port = await new Promise((resolve, reject) => {
    server.on('error', reject);
    server.stdout.on('data', (chunk) => {
      const match = /LISTENING (\d+)/.exec(String(chunk));
      if (match) resolve(Number(match[1]));
    });
  });
  base = `http://127.0.0.1:${port}`;
  app = await fakeApp(`ws://127.0.0.1:${port}/ws`);
  await new Promise((r) => setTimeout(r, 100));
});

after(async () => {
  app?.close();
  server?.kill();
  await rm(LOG_DIR, { recursive: true, force: true });
});

test('lists the connected app with its hello info', async () => {
  const { clients } = await get('/clients');
  assert.equal(clients.length, 1);
  assert.equal(clients[0].app, 'fake');
  assert.equal(clients[0].latest, true);
});

test('/cmd forwards to the app and returns its result', async () => {
  const ping = await post('/cmd', { action: 'dev.ping' });
  assert.equal(ping.status, 200);
  assert.deepEqual([ping.json.ok, ping.json.data], [true, { pong: true }]);
  const echo = await post('/cmd', { action: 'echo', args: { a: 1 } });
  assert.deepEqual(echo.json.data, { a: 1 });
  const bad = await post('/cmd', { action: 'nope' });
  assert.equal(bad.json.ok, false);
  assert.match(bad.json.error, /Unknown action/);
});

test('/cmd times out with 504 and validates input', async () => {
  const slow = await post('/cmd', { action: 'slow', timeoutMs: 200 });
  assert.equal(slow.status, 504);
  assert.equal((await post('/cmd', {})).status, 400);
  assert.equal((await post('/cmd', { action: 'dev.ping', client: 'missing' })).status, 404);
});

test('/batch runs steps in order and stops on the first failure', async () => {
  const good = await post('/batch', { steps: [{ action: 'dev.ping' }, { action: 'echo', args: { step: 2 }, delayMs: 10 }] });
  assert.equal(good.json.ok, true);
  assert.equal(good.json.results.length, 2);
  const bad = await post('/batch', { steps: [{ action: 'dev.ping' }, { action: 'nope' }, { action: 'dev.ping' }] });
  assert.equal(bad.json.ok, false);
  assert.equal(bad.json.results.length, 2);
  assert.equal(bad.json.completed, 1);
});

test('/logs and /events return what the app streamed, with filters', async () => {
  const all = await get('/logs');
  assert.equal(all.logs.length, 1);
  assert.equal(all.logs[0].msg, 'request failed');
  assert.equal((await get('/logs?level=error')).logs.length, 0);
  assert.equal((await get('/logs?tag=api&level=warn')).logs.length, 1);
  assert.equal((await get(`/logs?since=${all.logs[0].ts}`)).logs.length, 0);
  const { events } = await get('/events?kind=nav');
  assert.equal(events[0].route, 'Board');
});
