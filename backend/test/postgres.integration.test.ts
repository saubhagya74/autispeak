import 'reflect-metadata';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { INestApplication } from '@nestjs/common';
import { Pool } from 'pg';
import request from 'supertest';
import { AiClient } from '../src/ai/ai.client.js';
import { createApp } from '../src/bootstrap.js';
import { loadConfig } from '../src/config/config.js';

const databaseUrl = process.env.AUTISPEAK_TEST_DATABASE_URL;

test('Postgres API persists profile, phrases, quota, and spend in an isolated schema', { skip: !databaseUrl, timeout: 60_000 }, async (t) => {
  const schema = `autispeak_test_${randomBytes(8).toString('hex')}`;
  const admin = new Pool({ connectionString: databaseUrl, max: 1 });
  let app: INestApplication | undefined;

  await admin.query(`CREATE SCHEMA "${schema}"`);
  t.after(async () => {
    try {
      await app?.close();
    } finally {
      try {
        await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
      } finally {
        await admin.end();
      }
    }
  });

  const scopedUrl = new URL(databaseUrl!);
  scopedUrl.searchParams.set('options', `-c search_path=${schema}`);
  const config = loadConfig({
    JWT_SECRET: 'x'.repeat(40),
    DATABASE_URL: scopedUrl.toString(),
    AI_API_KEY: 'test-key',
    TTS_MODEL: '',
    DAILY_AI_LIMIT: '5',
    GLOBAL_DAILY_AI_LIMIT: '10',
  });
  const probe = new Pool({ connectionString: config.databaseUrl, max: 1 });
  try {
    const result = await probe.query<{ schema: string }>('SELECT current_schema() AS schema');
    assert.equal(result.rows[0]?.schema, schema, 'refusing to migrate unless the isolated schema is active');
  } finally {
    await probe.end();
  }

  const startApp = async () => {
    const instance = await createApp(config);
    app = instance;
    instance.get(AiClient).generate = async () => ({
      parsed: {
        suggested_message: 'I want water.',
        alternative_message: 'Water, please.',
        source_selections: [],
        clarification_required: false,
        clarification_question: '',
      },
      inputTokens: 600,
      outputTokens: 80,
    });
    await instance.init();
    return { app: instance, server: instance.getHttpServer() };
  };

  let running = await startApp();
  let server = running.server;
  const token = (await request(server).post('/api/auth/device').send({}).expect(200)).body.token;
  const auth = { Authorization: `Bearer ${token}` };

  await request(server).put('/api/profile').set(auth).send({ style: 'short' }).expect(200);
  const phrase = (await request(server)
    .post('/api/phrases')
    .set(auth)
    .send({ text: 'I need a break.', language: 'en' })
    .expect(201)).body;
  const generated = await request(server)
    .post('/api/messages/generate')
    .set(auth)
    .send({ selections: ['I want', 'water'], style: 'simple', language: 'en' })
    .expect(200);
  assert.equal(generated.body.quota.used, 1);
  const firstSpend = (await request(server).get('/api/health').expect(200)).body.budget.spentUsd;
  assert.ok(firstSpend > 0);

  await running.app.close();
  app = undefined;
  running = await startApp();
  server = running.server;

  assert.equal((await request(server).get('/api/profile').set(auth).expect(200)).body.style, 'short');
  const phrases = (await request(server).get('/api/phrases').set(auth).expect(200)).body;
  assert.deepEqual(phrases.map((saved: { id: string }) => saved.id), [phrase.id]);
  const generatedAgain = await request(server)
    .post('/api/messages/generate')
    .set(auth)
    .send({ selections: ['I want', 'water'], style: 'simple', language: 'en' })
    .expect(200);
  assert.equal(generatedAgain.body.quota.used, 2);
  const health = (await request(server).get('/api/health').expect(200)).body;
  assert.ok(health.budget.spentUsd > firstSpend);
});
