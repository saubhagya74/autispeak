#!/usr/bin/env node
// Tiny client for the dev server's HTTP API. Usage: node devtools/cli.mjs help
const BASE = (process.env.DEV_SERVER ?? 'http://localhost:8787').replace(/\/$/, '');

const HELP = `Usage: node devtools/cli.mjs <command> [json] [--client <id>] [--timeout <ms>]

  clients                         Connected apps
  logs [--level warn] [--tag api] [--limit 100]
  events [--kind nav] [--limit 100]
  tail [--level info]             Follow logs and events (Ctrl+C to stop)
  batch '<json steps array>'      Run steps in order, stop on the first failure
  <action> ['<json args>']        Send one command, e.g.
                                    dev.list
                                    nav.go '{"route":"Settings"}'
                                    ui.press '{"id":"make-sentence"}'

Server: ${BASE} (set DEV_SERVER to change)`;

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i].startsWith('--')) flags[argv[i].slice(2)] = argv[++i];
    else positional.push(argv[i]);
  }
  return { positional, flags };
}

async function call(method, path, body) {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => ({ ok: false, error: `HTTP ${res.status}` }));
  return { status: res.status, json };
}

function parseJson(text, what) {
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    console.error(`${what} must be JSON, got: ${text}`);
    process.exit(2);
  }
}

const query = (flags, keys) => {
  const params = new URLSearchParams();
  for (const key of keys) if (flags[key] !== undefined) params.set(key, flags[key]);
  const text = params.toString();
  return text ? `?${text}` : '';
};

const formatLog = (e) => `${new Date(e.ts).toLocaleTimeString()} [${e.client}] ${e.level.toUpperCase().padEnd(5)} [${e.tag}] ${e.msg}${e.data === undefined ? '' : ` ${JSON.stringify(e.data)}`}`;

async function tail(flags) {
  let since = Date.now() - 10_000;
  let eventsSince = since;
  console.error(`Following ${BASE} … (Ctrl+C to stop)`);
  for (;;) {
    try {
      const logs = await call('GET', `/logs${query({ ...flags, since }, ['since', 'level', 'tag', 'client'])}&limit=1000`);
      for (const entry of logs.json.logs ?? []) console.log(formatLog(entry));
      since = logs.json.logs?.at(-1)?.ts ?? since;
      const events = await call('GET', `/events?since=${eventsSince}&limit=1000`);
      for (const event of events.json.events ?? []) {
        const { ts, client, kind, ...rest } = event;
        console.log(`${new Date(ts).toLocaleTimeString()} [${client}] EVENT ${kind} ${JSON.stringify(rest)}`);
      }
      eventsSince = events.json.events?.at(-1)?.ts ?? eventsSince;
    } catch (error) {
      console.error(`server not reachable: ${error.message}`);
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
}

async function main() {
  const { positional, flags } = parseArgs(process.argv.slice(2));
  const [command, json] = positional;
  const common = { client: flags.client, timeoutMs: flags.timeout ? Number(flags.timeout) : undefined };
  let result;
  switch (command) {
    case undefined:
    case 'help':
    case '--help':
      console.log(HELP);
      return;
    case 'clients':
      result = await call('GET', '/clients');
      break;
    case 'logs':
      result = await call('GET', `/logs${query(flags, ['since', 'level', 'tag', 'limit', 'client'])}`);
      if (result.status === 200) {
        for (const entry of result.json.logs) console.log(formatLog(entry));
        return;
      }
      break;
    case 'events':
      result = await call('GET', `/events${query(flags, ['since', 'kind', 'limit'])}`);
      break;
    case 'tail':
      return tail(flags);
    case 'batch': {
      const steps = parseJson(json, 'steps');
      result = await call('POST', '/batch', { ...common, steps: Array.isArray(steps) ? steps : steps?.steps });
      break;
    }
    default:
      result = await call('POST', '/cmd', { ...common, action: command, args: parseJson(json, 'args') ?? {} });
  }
  console.log(JSON.stringify(result.json, null, 2));
  if (result.status >= 400 || result.json.ok === false) process.exitCode = 1;
}

main().catch((error) => {
  console.error(`Cannot reach ${BASE}: ${error.message}`);
  process.exitCode = 1;
});
