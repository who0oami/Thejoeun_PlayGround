// Metro automatically selects this file on iOS and Android.
import * as SQLite from 'expo-sqlite';

import { clampQuantity } from '@/domain/cart';
import { ADD_LOCAL_ITEM_SQL, CREATE_LOCAL_CART_SQL, LIST_LOCAL_ITEMS_SQL } from './cart-sql';
import { isSavedLine, type CartLine, type MenuItem } from './cart-storage.types';

type CartRow = { item_id: string; item_json: string; quantity: number };

const databases = new Map<string,Promise<SQLite.SQLiteDatabase>>();

function getDb(accountId: string): Promise<SQLite.SQLiteDatabase> {
  let dbPromise=databases.get(accountId);
  if (!dbPromise) {
    dbPromise = (async () => {
      const db = await SQLite.openDatabaseAsync(accountId==='guest'?'cup-and-go.db':'cup-and-go-'+accountId+'.db');
      await db.execAsync(CREATE_LOCAL_CART_SQL);
      return db;
    })().catch(error => {
      databases.delete(accountId);
      throw error;
    });
    databases.set(accountId,dbPromise);
  }
  return dbPromise;
}

export async function loadLocalCart(accountId = 'guest'): Promise<CartLine[]> {
  const db = await getDb(accountId);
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

export async function addLocalCart(item: MenuItem, quantity: number, accountId = 'guest'): Promise<CartLine[]> {
  const db = await getDb(accountId);
  await db.runAsync(ADD_LOCAL_ITEM_SQL, item.id, JSON.stringify(item), clampQuantity(quantity));
  return loadLocalCart(accountId);
}

export async function changeLocalQuantity(itemId: string, quantity: number, accountId = 'guest'): Promise<CartLine[]> {
  const db = await getDb(accountId);
  if (quantity <= 0) await db.runAsync('DELETE FROM cart_items WHERE item_id = ?', itemId);
  else await db.runAsync('UPDATE cart_items SET quantity = ? WHERE item_id = ?', clampQuantity(quantity), itemId);
  return loadLocalCart(accountId);
}

export async function removeLocalItem(itemId: string, accountId = 'guest'): Promise<CartLine[]> {
  const db = await getDb(accountId);
  await db.runAsync('DELETE FROM cart_items WHERE item_id = ?', itemId);
  return loadLocalCart(accountId);
}

export async function clearLocalCart(accountId = 'guest'): Promise<CartLine[]> {
  const db = await getDb(accountId);
  await db.runAsync('DELETE FROM cart_items');
  return [];
}
