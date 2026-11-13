import type { CartLine, MenuItem } from '@/types/menu';

export type { CartLine, MenuItem };

// Only harmless menu snapshots and quantities are stored locally.
// Product pricing is always revalidated by the order server.
export function isSavedLine(value: unknown): value is CartLine {
  if (!value || typeof value !== 'object') return false;
  const line = value as Partial<CartLine>;
  if (!line.item || typeof line.item !== 'object') return false;
  return typeof line.item.id === 'string' && typeof line.item.name === 'string' &&
    typeof line.item.price === 'number' && Number.isFinite(line.item.price) &&
    Number.isInteger(line.quantity) && (line.quantity ?? 0) >= 1 && (line.quantity ?? 0) <= 20;
}
