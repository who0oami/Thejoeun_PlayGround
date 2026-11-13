import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

import { ADD_LOCAL_ITEM_SQL, CREATE_LOCAL_CART_SQL, LIST_LOCAL_ITEMS_SQL } from '../src/services/cart-sql.ts';

test('local cart SQL persists separate items, combines duplicates and clamps to 20', () => {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(CREATE_LOCAL_CART_SQL);
    const upsert = db.prepare(ADD_LOCAL_ITEM_SQL);
    upsert.run('coffee_01', JSON.stringify({ id: 'coffee_01', price: 3200 }), 18);
    upsert.run('coffee_01', JSON.stringify({ id: 'coffee_01', price: 3200 }), 9);
    upsert.run('cookie_01', JSON.stringify({ id: 'cookie_01', price: 2000 }), 2);
    const items = db.prepare(LIST_LOCAL_ITEMS_SQL).all();
    assert.equal(items.length, 2);
    assert.equal(items.find(line => line.item_id === 'coffee_01').quantity, 20);
    assert.equal(items.find(line => line.item_id === 'cookie_01').quantity, 2);
    db.prepare('UPDATE cart_items SET quantity = ? WHERE item_id = ?').run(5, 'coffee_01');
    assert.equal(db.prepare('SELECT quantity FROM cart_items WHERE item_id = ?').get('coffee_01').quantity, 5);
    db.prepare('DELETE FROM cart_items WHERE item_id = ?').run('coffee_01');
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM cart_items').get().n, 1);
    assert.throws(() => db.prepare(ADD_LOCAL_ITEM_SQL).run('bad', '{}', 0));
  } finally {
    db.close();
  }
});
