// Metro automatically selects this file on iOS and Android.
import * as SQLite from 'expo-sqlite';

import { clampQuantity } from '@/domain/cart';
import { ADD_LOCAL_ITEM_SQL, CREATE_LOCAL_CART_SQL, LIST_LOCAL_ITEMS_SQL } from './cart-sql';
import { isSavedLine, type CartLine, type MenuItem } from './cart-storage.types';

type CartRow = { item_id: string; item_json: string; quantity: number };

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

function getDb(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync('cup-and-go.db');
      await db.execAsync(CREATE_LOCAL_CART_SQL);
      return db;
    })().catch(error => {
      dbPromise = null; // retry a transient initialization failure
      throw error;
    });
  }
  return dbPromise;
}

export async function loadLocalCart(): Promise<CartLine[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<CartRow>(
    LIST_LOCAL_ITEMS_SQL,
  );
  return rows.map(row => {
    const value: unknown = { item: JSON.parse(row.item_json), quantity: row.quantity };
    if (!isSavedLine(value) || value.item.id !== row.item_id) {
      throw new Error('기기에 저장된 장바구니 데이터가 올바르지 않아요.');
    }
    return value;
  });
}

export async function addLocalCart(item: MenuItem, quantity: number): Promise<CartLine[]> {
  const db = await getDb();
  await db.runAsync(ADD_LOCAL_ITEM_SQL, item.id, JSON.stringify(item), clampQuantity(quantity));
  return loadLocalCart();
}

export async function changeLocalQuantity(itemId: string, quantity: number): Promise<CartLine[]> {
  const db = await getDb();
  if (quantity <= 0) await db.runAsync('DELETE FROM cart_items WHERE item_id = ?', itemId);
  else await db.runAsync('UPDATE cart_items SET quantity = ? WHERE item_id = ?', clampQuantity(quantity), itemId);
  return loadLocalCart();
}

export async function removeLocalItem(itemId: string): Promise<CartLine[]> {
  const db = await getDb();
  await db.runAsync('DELETE FROM cart_items WHERE item_id = ?', itemId);
  return loadLocalCart();
}

export async function clearLocalCart(): Promise<CartLine[]> {
  const db = await getDb();
  await db.runAsync('DELETE FROM cart_items');
  return [];
}
