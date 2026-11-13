import assert from 'node:assert/strict';
import test from 'node:test';

import { addLine, clampQuantity, setLineQuantity, totalPrice, totalQuantity } from '../src/domain/cart';
import type { MenuItem } from '../src/types/menu';

const coffee: MenuItem = {
  id: 'americano', name: '아메리카노', englishName: 'Americano', category: 'coffee',
  description: '테스트용', price: 4200, emoji: '☕', background: '#FFFFFF', badge: null,
};
const cookie: MenuItem = { ...coffee, id: 'cookie', name: '쿠키', category: 'bakery', price: 3200 };

test('새 메뉴를 추가하고 중복 메뉴의 수량을 합친다', () => {
  const first = addLine([], coffee, 2);
  const second = addLine(first, coffee, 3);
  assert.equal(second.length, 1);
  assert.equal(second[0].quantity, 5);
});

test('서로 다른 메뉴의 수량과 가격을 합산한다', () => {
  const lines = addLine(addLine([], coffee, 2), cookie, 1);
  assert.equal(totalQuantity(lines), 3);
  assert.equal(totalPrice(lines), 11600);
});

test('수량을 0으로 바꾸면 품목을 제거한다', () => {
  const lines = addLine([], coffee);
  assert.deepEqual(setLineQuantity(lines, coffee.id, 0), []);
});

test('수량은 1~20개 범위를 지킨다', () => {
  assert.equal(clampQuantity(-10), 1);
  assert.equal(clampQuantity(999), 20);
  assert.equal(clampQuantity(Number.NaN), 1);
  assert.equal(addLine(addLine([], coffee, 18), coffee, 9)[0].quantity, 20);
});
