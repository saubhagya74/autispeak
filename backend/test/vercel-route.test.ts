import { test } from 'node:test';
import assert from 'node:assert/strict';
import { restoreVercelApiPath } from '../src/vercel-route.js';

test('rewritten Vercel API paths reach Express with their query preserved', () => {
  const request = {
    url: '/api/index?__vercel_path=guardian%2FABC123%2Fupdates&since=2026-01-01',
    query: { __vercel_path: ['guardian', 'ABC123', 'updates'] },
  };

  restoreVercelApiPath(request);

  assert.equal(request.url, '/api/guardian/ABC123/updates?since=2026-01-01');
});
