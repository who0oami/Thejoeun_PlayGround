// Fallback for Expo Web. Native iOS/Android use cart-storage.native.ts (SQLite).
import AsyncStorage from '@react-native-async-storage/async-storage';

import { addLine, setLineQuantity } from '@/domain/cart';
import { isSavedLine, type CartLine, type MenuItem } from './cart-storage.types';

const KEY = '@cup-and-go/web-cart-v2';

export async function loadLocalCart(): Promise<CartLine[]> {
  const value = await AsyncStorage.getItem(KEY);
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every(isSavedLine)) {
    throw new Error('저장된 장바구니를 읽을 수 없어요.');
  }
  return parsed;
}

async function save(lines: CartLine[]): Promise<CartLine[]> {
  await AsyncStorage.setItem(KEY, JSON.stringify(lines));
  return lines;
}

export async function addLocalCart(item: MenuItem, quantity: number): Promise<CartLine[]> {
  return save(addLine(await loadLocalCart(), item, quantity));
}

export async function changeLocalQuantity(itemId: string, quantity: number): Promise<CartLine[]> {
  return save(setLineQuantity(await loadLocalCart(), itemId, quantity));
}

export async function removeLocalItem(itemId: string): Promise<CartLine[]> {
  return save((await loadLocalCart()).filter(line => line.item.id !== itemId));
}

export async function clearLocalCart(): Promise<CartLine[]> {
  return save([]);
}
