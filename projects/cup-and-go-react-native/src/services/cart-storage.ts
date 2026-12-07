// Fallback for Expo Web. Native iOS/Android use cart-storage.native.ts (SQLite).
import AsyncStorage from '@react-native-async-storage/async-storage';

import { addLine, setLineQuantity } from '@/domain/cart';
import { isSavedLine, type CartLine, type MenuItem } from './cart-storage.types';

const KEY = '@cup-and-go/web-cart-v2';

export async function loadLocalCart(accountId = 'guest'): Promise<CartLine[]> {
  const value = await AsyncStorage.getItem(KEY+':'+accountId);
  if (!value) return [];
  const parsed: unknown = JSON.parse(value);
  if (!Array.isArray(parsed) || !parsed.every(isSavedLine)) {
    throw new Error('저장된 장바구니를 읽을 수 없어요.');
  }
  return parsed;
}

async function save(lines: CartLine[], accountId:string): Promise<CartLine[]> {
  await AsyncStorage.setItem(KEY+':'+accountId, JSON.stringify(lines));
  return lines;
}

export async function addLocalCart(item: MenuItem, quantity: number, accountId = 'guest'): Promise<CartLine[]> {
  return save(addLine(await loadLocalCart(accountId), item, quantity),accountId);
}

export async function changeLocalQuantity(itemId: string, quantity: number, accountId = 'guest'): Promise<CartLine[]> {
  return save(setLineQuantity(await loadLocalCart(accountId), itemId, quantity),accountId);
}

export async function removeLocalItem(itemId: string, accountId = 'guest'): Promise<CartLine[]> {
  return save((await loadLocalCart(accountId)).filter(line => line.item.id !== itemId),accountId);
}

export async function clearLocalCart(accountId = 'guest'): Promise<CartLine[]> {
  return save([],accountId);
}
