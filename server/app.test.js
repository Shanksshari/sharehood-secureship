const test = require('node:test');
const assert = require('node:assert');
const { createApp } = require('./app');

test('ShareHood API', async (t) => {
  const server = createApp().listen(0);
  const base = `http://127.0.0.1:${server.address().port}`;
  t.after(() => server.close());

  const health = await (await fetch(`${base}/api/health`)).json();
  assert.strictEqual(health.status, 'ok');
  assert.strictEqual(health.database, 'connected');

  const items = await (await fetch(`${base}/api/items`)).json();
  assert.ok(items.length >= 5);

  const bad = await fetch(`${base}/api/items`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  assert.strictEqual(bad.status, 400);

  const borrow = await fetch(`${base}/api/items/${items[0].id}/borrow`, { method: 'POST' });
  assert.strictEqual((await borrow.json()).status, 'Borrowed');
  const again = await fetch(`${base}/api/items/${items[0].id}/borrow`, { method: 'POST' });
  assert.strictEqual(again.status, 409);

  const metrics = await (await fetch(`${base}/metrics`)).text();
  assert.match(metrics, /sharehood_borrow_requests_total 1/);
});
