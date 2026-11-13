// Shared SQL statements: tested with Node's SQLite implementation.
// expo-sqlite executes the same SQL on iOS/Android.
export const CREATE_LOCAL_CART_SQL = `
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS cart_items (
    item_id TEXT PRIMARY KEY NOT NULL,
    item_json TEXT NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
    created_at INTEGER NOT NULL DEFAULT (unixepoch())
  );
`;

export const ADD_LOCAL_ITEM_SQL = `
  INSERT INTO cart_items (item_id, item_json, quantity) VALUES (?, ?, ?)
  ON CONFLICT(item_id) DO UPDATE SET
    item_json = excluded.item_json,
    quantity = MIN(20, cart_items.quantity + excluded.quantity)
`;

export const LIST_LOCAL_ITEMS_SQL =
  'SELECT item_id, item_json, quantity FROM cart_items ORDER BY created_at, item_id';
