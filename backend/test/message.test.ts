import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildTemplateMessage } from '../src/messages/template.js';
import { validateMessage } from '../src/messages/message.validator.js';
import { parseJsonReply } from '../src/ai/ai.client.js';
import { loadConfig } from '../src/config/config.js';

const ok = (s: string, a = s) => ({ suggested_message: s, alternative_message: a, source_selections: [], clarification_required: false, clarification_question: '' });

test('template keeps first-person selections as one sentence', () => {
  assert.equal(buildTemplateMessage(['I want', 'water'], 'en').suggested_message, 'I want water.');
});

test('template turns separate concepts into separate literal sentences', () => {
  assert.equal(buildTemplateMessage(['too loud', 'break'], 'en').suggested_message, 'Too loud. Break.');
});

test('template uses Devanagari full stop for Nepali', () => {
  assert.equal(buildTemplateMessage(['मलाई', 'पानी चाहियो'], 'ne').suggested_message, 'मलाई पानी चाहियो।');
});

test('validator accepts faithful output', () => {
  assert.deepEqual(validateMessage(ok('It is too loud. I need a break.'), ['too loud', 'break'], 'en'), { ok: true });
});

test('validator rejects invented feelings', () => {
  assert.equal(validateMessage(ok('I feel angry and want water.'), ['I want', 'water'], 'en').reason, 'invented_feeling');
});

test('validator allows feelings the user selected', () => {
  assert.equal(validateMessage(ok('I am tired.'), ['I am', 'tired'], 'en').ok, true);
});

test('validator rejects dropped selections', () => {
  assert.equal(validateMessage(ok('I want juice.'), ['I want', 'water'], 'en').reason, 'missing_selection');
});

test('validator requires a question when clarification is needed', () => {
  assert.equal(validateMessage({ ...ok('x'), clarification_required: true, clarification_question: ' ' }, ['yes', 'no'], 'en').ok, false);
  assert.equal(validateMessage({ ...ok('x'), clarification_required: true, clarification_question: 'Yes or no?' }, ['yes', 'no'], 'en').ok, true);
});

test('validator rejects schema violations and links', () => {
  assert.equal(validateMessage({ suggested_message: 1 }, ['a'], 'en').ok, false);
  assert.equal(validateMessage(ok('Water http://x.y'), ['water'], 'en').reason, 'unsafe_content');
});

test('AI replies wrapped in code fences still parse', () => {
  assert.deepEqual(parseJsonReply('```json\n{"a":1}\n```'), { a: 1 });
});

test('placeholder API keys count as not configured', () => {
  const base = { JWT_SECRET: 'x'.repeat(40) };
  assert.equal(loadConfig({ ...base, AI_API_KEY: '<your-openai-api-key>' }).aiApiKey, '');
  assert.equal(loadConfig({ ...base, AI_API_KEY: 'sk-abc' }).ttsApiKey, 'sk-abc');
});

test('Vercel requires persistent PostgreSQL instead of falling back to ephemeral SQLite', () => {
  const base = { JWT_SECRET: 'x'.repeat(40), VERCEL: '1' };
  assert.throws(() => loadConfig(base), /DATABASE_URL is required on Vercel/);
  assert.equal(loadConfig({ ...base, DATABASE_URL: 'postgres://db.example/autispeak' }).databaseUrl, 'postgres://db.example/autispeak');
});
