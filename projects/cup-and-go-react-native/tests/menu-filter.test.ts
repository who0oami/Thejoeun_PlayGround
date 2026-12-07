import assert from 'node:assert/strict';
import { test } from 'node:test';
import { filterMenu } from '../src/domain/menu-filter';
import type { MenuItem } from '../src/types/menu';

const base = { description: '', price: 4500, emoji: '☕', background: '#ffffff', badge: null };
const menu: MenuItem[] = [
  { ...base, id: 'latte', name: '카페라떼', englishName: 'Cafe Latte', category: 'coffee' },
  { ...base, id: 'tea', name: '홍차', englishName: 'Black Tea', category: 'noncoffee' },
];
test('search ignores surrounding spaces and English case', () => {
  assert.deepEqual(filterMenu(menu, 'all', ' LATTE ').map(x => x.id), ['latte']);
});
test('category and search both apply', () => {
  assert.deepEqual(filterMenu(menu, 'noncoffee', '라떼'), []);
  assert.deepEqual(filterMenu(menu, 'coffee', '').map(x => x.id), ['latte']);
});
test('empty catalog and no matches return empty arrays', () => {
  assert.deepEqual(filterMenu([], 'all', ''), []);
  assert.deepEqual(filterMenu(menu, 'all', '없음'), []);
});
