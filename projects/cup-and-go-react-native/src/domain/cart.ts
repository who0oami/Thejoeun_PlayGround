import type { CartLine, MenuItem } from '../types/menu';

const MIN_QUANTITY = 1;
const MAX_QUANTITY = 20;

export function clampQuantity(value: number): number {
  if (!Number.isFinite(value)) return MIN_QUANTITY;
  return Math.max(MIN_QUANTITY, Math.min(MAX_QUANTITY, Math.floor(value)));
}

export function addLine(lines: CartLine[], item: MenuItem, quantity = 1): CartLine[] {
  const safeQuantity = clampQuantity(quantity);
  const existing = lines.find((line) => line.item.id === item.id);
  if (!existing) return [...lines, { item, quantity: safeQuantity }];
  return lines.map((line) =>
    line.item.id === item.id
      ? { ...line, quantity: clampQuantity(line.quantity + safeQuantity) }
      : line,
  );
}

export function setLineQuantity(lines: CartLine[], id: string, quantity: number): CartLine[] {
  if (quantity <= 0) return lines.filter((line) => line.item.id !== id);
  return lines.map((line) =>
    line.item.id === id ? { ...line, quantity: clampQuantity(quantity) } : line,
  );
}

export const totalQuantity = (lines: CartLine[]) =>
  lines.reduce((sum, line) => sum + line.quantity, 0);

export const totalPrice = (lines: CartLine[]) =>
  lines.reduce((sum, line) => sum + line.item.price * line.quantity, 0);
