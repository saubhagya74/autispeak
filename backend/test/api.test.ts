import 'reflect-metadata';
import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createApp } from '../src/bootstrap.js';
import { loadConfig } from '../src/config/config.js';
import { FoundryAgentClient } from '../src/messages/foundry-agent.client.js';

let app: INestApplication;
let server: any;
let token: string;
let agentReply: unknown;

before(async () => {
  const config = loadConfig({ JWT_SECRET: 'x'.repeat(40), DB_PATH: ':memory:', FOUNDRY_PROJECT_ENDPOINT: 'https://stub', DAILY_AI_LIMIT: '3' });
  app = await createApp(config);
  const agent = app.get(FoundryAgentClient);
  agent.generate = async () => {
    if (agentReply instanceof Error) throw agentReply;
    return { parsed: agentReply, totalTokens: 10 };
  };
  await app.init();
  server = app.getHttpServer();
  token = (await request(server).post('/api/auth/device').send({}).expect(200)).body.token;
});

after(() => app.close());

const auth = () => ({ Authorization: `Bearer ${token}` });

test('health is public', async () => {
  const r = await request(server).get('/api/health').expect(200);
  assert.equal(r.body.ok, true);
});

test('protected routes need a device token', async () => {
  await request(server).get('/api/profile').expect(401);
});

test('valid AI output is returned and selections cannot be overridden', async () => {
  agentReply = { suggested_message: 'I want water.', alternative_message: 'Water, please.', source_selections: ['juice'], clarification_required: false, clarification_question: '' };
  const r = await request(server).post('/api/messages/generate').set(auth()).send({ selections: ['I want', 'water'], style: 'simple', language: 'en' }).expect(200);
  assert.equal(r.body.source, 'ai');
  assert.deepEqual(r.body.source_selections, ['I want', 'water']);
  assert.equal(r.body.quota.used, 1);
});

test('invented meaning falls back to the template', async () => {
  agentReply = { suggested_message: 'I am sad and want water.', alternative_message: 'Water.', source_selections: [], clarification_required: false, clarification_question: '' };
  const r = await request(server).post('/api/messages/generate').set(auth()).send({ selections: ['I want', 'water'], style: 'simple', language: 'en' }).expect(200);
  assert.equal(r.body.source, 'template');
  assert.equal(r.body.suggested_message, 'I want water.');
});

test('agent errors fall back to the template', async () => {
  agentReply = new Error('boom');
  const r = await request(server).post('/api/messages/generate').set(auth()).send({ selections: ['break'], style: 'short', language: 'en' }).expect(200);
  assert.equal(r.body.source, 'template');
});

test('daily AI limit returns 429', async () => {
  const r = await request(server).post('/api/messages/generate').set(auth()).send({ selections: ['break'], style: 'short', language: 'en' }).expect(429);
  assert.equal(r.body.quota.limit, 3);
});

test('input validation rejects bad payloads', async () => {
  await request(server).post('/api/messages/generate').set(auth()).send({ selections: [], style: 'simple', language: 'en' }).expect(400);
  await request(server).post('/api/messages/generate').set(auth()).send({ selections: ['x'.repeat(41)], style: 'simple', language: 'en' }).expect(400);
  await request(server).post('/api/messages/generate').set(auth()).send({ selections: ['a'], style: 'weird', language: 'en' }).expect(400);
});

test('profile, phrases, guardian and delete-me flow', async () => {
  const p = await request(server).put('/api/profile').set(auth()).send({ style: 'short', theme: 'calmDark', textScale: 1.25, speechRate: 0.85 }).expect(200);
  assert.equal(p.body.style, 'short');
  assert.equal(p.body.aiEnabled, true);

  const phrase = await request(server).post('/api/phrases').set(auth()).send({ text: 'I need a break.', language: 'en' }).expect(201);
  assert.equal((await request(server).get('/api/phrases').set(auth()).expect(200)).body.length, 1);

  await request(server).post('/api/guardian/updates').set(auth()).send({ text: 'hi' }).expect(400);
  const { code } = (await request(server).post('/api/guardian/link').set(auth()).expect(201)).body;
  assert.match(code, /^[A-Z0-9]{6}$/);
  await request(server).post('/api/guardian/updates').set(auth()).send({ text: 'I need a break.' }).expect(201);
  const updates = await request(server).get(`/api/guardian/${code.toLowerCase()}/updates`).expect(200);
  assert.equal(updates.body[0].text, 'I need a break.');

  await request(server).delete(`/api/phrases/${phrase.body.id}`).set(auth()).expect(200);
  await request(server).delete('/api/me').set(auth()).expect(200);
  await request(server).get('/api/profile').set(auth()).expect(401);
  await request(server).get(`/api/guardian/${code}/updates`).expect(404);
});
