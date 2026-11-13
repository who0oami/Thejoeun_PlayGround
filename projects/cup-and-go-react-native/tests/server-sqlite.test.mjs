import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import test from 'node:test';

import { createMockApiServer } from '../scripts/mock-api.mjs';

async function listen(dbFile) {
  const server = createMockApiServer({ databaseFile: dbFile });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  return { server, url: `http://127.0.0.1:${address.port}` };
}
async function close(server) {
  await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
}
const header = { 'Content-Type': 'application/json', 'X-Demo-Client-Id': 'demo_test_user_001' };
const other = { 'Content-Type': 'application/json', 'X-Demo-Client-Id': 'demo_other_user_02' };
const request = (base, path, method = 'GET', body, headers = header) =>
  fetch(base + path, { method, headers, body: body ? JSON.stringify(body) : undefined });

test('GET /menu + simulated 503 + SQLite health endpoint', async () => {
  const { server, url } = await listen(':memory:');
  try {
    const menu = await request(url, '/menu?delay=0');
    const items = await menu.json();
    assert.equal(menu.status, 200);
    assert.ok(items.length >= 6);
    assert.equal(menu.headers.get('access-control-allow-origin'), '*');
    assert.equal((await (await request(url, '/health')).json()).storage, 'sqlite');
    assert.equal((await request(url, '/menu?fail=1&delay=0')).status, 503);
  } finally { await close(server); }
});

test('POST, PATCH, DELETE /cart endpoints remain available for REST learning', async () => {
  const { server, url } = await listen(':memory:');
  try {
    const products = await (await request(url, '/menu?delay=0')).json();
    const itemId = products[0].id;
    let res = await request(url, '/cart/items', 'POST', { itemId, quantity: 2 });
    assert.equal(res.status, 201);
    assert.equal((await res.json()).count, 2);
    res = await request(url, `/cart/items/${itemId}`, 'PATCH', { quantity: 3 });
    assert.equal((await res.json()).count, 3);
    res = await request(url, `/cart/items/${itemId}`, 'DELETE');
    assert.equal((await res.json()).count, 0);
    assert.equal((await request(url, '/cart/items', 'POST', { itemId, quantity: 100 })).status, 400);
  } finally { await close(server); }
});

test('POST /orders uses server-side prices, idempotency, isolation, and survives restart', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'cup-go-sqlite-'));
  const dbFile = join(directory, 'orders.db');
  const payload = { requestId: 'request_001_abc', items: [] };
  let { server, url } = await listen(dbFile);
  try {
    const menu = await (await request(url, '/menu?delay=0')).json();
    payload.items = [{ itemId: menu[0].id, quantity: 2, price: 1 }];
    const first = await request(url, '/orders', 'POST', payload);
    assert.equal(first.status, 201);
    const order = (await first.json()).order;
    assert.equal(order.subtotal, menu[0].price * 2, 'client-supplied price must be ignored');
    assert.equal(order.count, 2);
    const duplicate = await request(url, '/orders', 'POST', payload);
    assert.equal(duplicate.status, 200);
    assert.equal((await duplicate.json()).order.id, order.id);
    assert.equal((await request(url, '/orders', 'POST', { ...payload, items: [{ itemId: menu[0].id, quantity: 3 }] })).status, 409);
    assert.equal((await (await request(url, '/orders', 'GET', undefined, other)).json()).length, 0);
    assert.equal((await request(url, '/orders', 'POST', { requestId: 'request_002_abc', items: [{ itemId: 'unknown', quantity: 1 }] })).status, 422);
    await close(server);
    ({ server, url } = await listen(dbFile));
    const saved = await (await request(url, '/orders')).json();
    assert.equal(saved.length, 1);
    assert.equal(saved[0].id, order.id);
  } finally {
    if (server.listening) await close(server);
    await rm(directory, { recursive: true, force: true });
  }
});
