import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import test from 'node:test';

import { createMockApiServer } from '../scripts/mock-api.mjs';

test('메뉴 API는 JSON과 CORS 헤더를 반환한다', async () => {
  const server = createMockApiServer({ databaseFile: ':memory:' });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${address.port}/menu?delay=0`);
    const menu = await response.json() as { id: string; price: number }[];
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), '*');
    assert.ok(menu.length >= 6);
    assert.equal(typeof menu[0].price, 'number');
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  }
});

test('API 실패 시 503 응답을 재현할 수 있다', async () => {
  const server = createMockApiServer({ databaseFile: ':memory:' });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  try {
    const address = server.address() as AddressInfo;
    const response = await fetch(`http://127.0.0.1:${address.port}/menu?fail=1&delay=0`);
    assert.equal(response.status, 503);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
  }
});
