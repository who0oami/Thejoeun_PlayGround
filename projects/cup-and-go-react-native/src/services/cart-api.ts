import AsyncStorage from '@react-native-async-storage/async-storage';

import type { CartLine } from '@/types/menu';
import { API_BASE_URL } from './api-config';

const CLIENT_KEY = '@cup-and-go/demo-client-id-v1';
const PENDING_KEY = '@cup-and-go/pending-order-v1';

export type OrderStatus = 'demo_placed' | 'preparing' | 'ready' | 'completed' | 'cancelled';
export type PaymentMethod = 'card'|'kakao'|'naver';
export type PaymentScenario = 'success'|'failure';
export const paymentLabels:Record<PaymentMethod,string>={card:'신용·체크카드',kakao:'카카오페이',naver:'네이버페이'};
export type ReceiptVerification='valid'|'invalid'|'unsigned';
export interface ReceiptSignature {algorithm:'ML-DSA-65';keyId:string;signature:string;}
export interface DemoPayment {receipt?:ReceiptSignature;refundReceipt?:ReceiptSignature;verification?:ReceiptVerification;refundVerification?:ReceiptVerification;id:string;method:PaymentMethod;status:'paid'|'refunded';amount:number;currency:'KRW';paidAt:string;mode:'simulation';refundId?:string;refundedAt?:string;refundAmount?:number;}
export interface DemoOrder {
  payment?:DemoPayment;
  id: string;
  lines: CartLine[];
  count: number;
  subtotal: number;
  createdAt: string;
  status: OrderStatus;
  cancelReason?: string;
  cancelledAt?: string;
  updatedAt?: string;
  history?: { status: OrderStatus; at: string; reason?: string }[];
}

export async function getOrCreateDemoId(): Promise<string> {
  const existing = await AsyncStorage.getItem(CLIENT_KEY);
  if (existing && /^[a-zA-Z0-9_-]{8,80}$/.test(existing)) return existing;
  const id = `demo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
  await AsyncStorage.setItem(CLIENT_KEY, id);
  return id;
}

// A persisted request id prevents a network retry from creating a duplicate demo order.
export async function getCheckoutRequestId(lines: CartLine[], accountId = 'guest'): Promise<string> {
  const signature = JSON.stringify(lines.map(line => ({ id: line.item.id, quantity: line.quantity }))
    .sort((a, b) => a.id.localeCompare(b.id)));
  const previous = await AsyncStorage.getItem(PENDING_KEY+':'+accountId);
  if (previous) {
    try {
      const parsed = JSON.parse(previous) as { signature?: string; requestId?: string };
      if (parsed.signature === signature && parsed.requestId && /^[a-zA-Z0-9_-]{8,100}$/.test(parsed.requestId)) {
        return parsed.requestId;
      }
    } catch { /* replace invalid persisted request */ }
  }
  const requestId = `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`;
  await AsyncStorage.setItem(PENDING_KEY+':'+accountId, JSON.stringify({ signature, requestId }));
  return requestId;
}

export async function clearCheckoutRequestId(accountId = 'guest'): Promise<void> {
  await AsyncStorage.removeItem(PENDING_KEY+':'+accountId);
}

export async function submitOrder(clientId: string, lines: CartLine[], requestId: string, token?:string, payment?:{method:PaymentMethod;scenario:PaymentScenario;expectedAmount:number}): Promise<DemoOrder> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${API_BASE_URL}/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Demo-Client-Id': clientId, ...(token?{Authorization:'Bearer '+token}:{}) },
      body: JSON.stringify({
        requestId,
        payment,
        items: lines.map(line => ({ itemId: line.item.id, quantity: line.quantity })),
      }),
      signal: controller.signal,
    });
    const result: unknown = await response.json();
    if (!response.ok) {
      const message = result && typeof result === 'object' && 'message' in result &&
        typeof result.message === 'string' ? result.message : `서버 오류 (${response.status})`;
      throw new Error(message);
    }
    if (!result || typeof result !== 'object' || !('order' in result)) {
      throw new Error('서버에서 받은 주문 응답이 올바르지 않아요.');
    }
    const order = result.order as DemoOrder;
    if (!order || typeof order.id !== 'string' || !Array.isArray(order.lines) ||
        typeof order.subtotal !== 'number') {
      throw new Error('서버에서 받은 주문 내역이 올바르지 않아요.');
    }
    return order;
  } catch (error) {
    if (controller.signal.aborted) throw new Error('주문 요청 시간이 초과됐어요. 다시 시도해 주세요.');
    if (error instanceof Error && (error.message.includes('Network request failed') ||
        error.message.includes('Failed to fetch'))) {
      throw new Error('주문을 접수하지 못했어요. 장바구니는 그대로 유지돼요.');
    }
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}
