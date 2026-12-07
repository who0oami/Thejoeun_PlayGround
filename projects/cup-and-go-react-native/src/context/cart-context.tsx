import { createContext, type PropsWithChildren, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';

import { totalPrice, totalQuantity } from '@/domain/cart';
import { clearCheckoutRequestId, getCheckoutRequestId, getOrCreateDemoId, submitOrder,
  type DemoOrder, type PaymentMethod, type PaymentScenario } from '@/services/cart-api';
import { addLocalCart, changeLocalQuantity, clearLocalCart, loadLocalCart,
  removeLocalItem } from '@/services/cart-storage';
import type { CartLine, MenuItem } from '@/types/menu';

interface CartContextValue {
  lines: CartLine[];
  count: number;
  subtotal: number;
  loading: boolean;
  busy: boolean;
  error: string | null;
  retry: () => Promise<void>;
  clearError: () => void;
  add: (item: MenuItem, quantity?: number) => Promise<boolean>;
  changeQuantity: (id: string, quantity: number) => Promise<boolean>;
  remove: (id: string) => Promise<boolean>;
  clear: () => Promise<boolean>;
  placeOrder: (method:PaymentMethod,scenario:PaymentScenario,expectedAmount:number) => Promise<DemoOrder | null>;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children,accountId='guest',token='' }: PropsWithChildren<{accountId?:string;token?:string}>) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);
  const readyRef = useRef(false);

  const retry = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    readyRef.current = false;
    setLoading(true);
    setError(null);
    try {
      setLines(await loadLocalCart(accountId));
      readyRef.current = true;
    } catch (cause) {
      readyRef.current = false;
      setError(cause instanceof Error ? cause.message : '기기에 저장된 장바구니를 불러올 수 없어요.');
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [accountId]);

  useEffect(() => {
    let active = true;
    inFlight.current = true;
    readyRef.current = false;
    // Initial loading is already true. Only publish the asynchronous SQLite result.
    void loadLocalCart(accountId)
      .then((savedLines) => {
        if (!active) return;
        readyRef.current = true;
        setLines(savedLines);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        readyRef.current = false;
        setError(cause instanceof Error ? cause.message : '기기에 저장된 장바구니를 불러올 수 없어요.');
      })
      .finally(() => {
        if (!active) return;
        inFlight.current = false;
        setLoading(false);
      });
    return () => { active = false; };
  }, [accountId]);

  const perform = useCallback(async <T,>(operation: () => Promise<T>, update: (result: T) => void): Promise<T | null> => {
    if (inFlight.current || loading || !readyRef.current) {
      setError('이전 작업이 끝난 후 다시 시도해 주세요.');
      return null;
    }
    inFlight.current = true;
    setBusy(true);
    setError(null);
    try {
      const result = await operation();
      update(result);
      return result;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '요청 처리에 실패했어요. 다시 시도해 주세요.');
      return null;
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }, [loading]);

  const add = useCallback(async (item: MenuItem, quantity = 1) =>
    (await perform(() => addLocalCart(item, quantity,accountId), setLines)) !== null,
  [perform,accountId]);
  const remove = useCallback(async (itemId: string) =>
    (await perform(() => removeLocalItem(itemId,accountId), setLines)) !== null,
  [perform,accountId]);
  const changeQuantity = useCallback(async (itemId: string, quantity: number) =>
    (await perform(() => changeLocalQuantity(itemId, quantity,accountId), setLines)) !== null,
  [perform,accountId]);
  const clear = useCallback(async () =>
    (await perform(()=>clearLocalCart(accountId), setLines)) !== null,
  [perform,accountId]);
  const placeOrder = useCallback(async (method:PaymentMethod,scenario:PaymentScenario,expectedAmount:number) => {
    const result = await perform(async () => {
      // Read SQLite immediately before checkout: the server recalculates prices.
      const latest = await loadLocalCart(accountId);
      if (!latest.length) throw new Error('장바구니가 비어 있어요.');
      const id = await getOrCreateDemoId();
      const requestId = await getCheckoutRequestId(latest,accountId);
      const order = await submitOrder(id, latest, requestId,token,{method,scenario,expectedAmount});
      await clearLocalCart(accountId);
      // At this point the order has been created and the cart has been cleared.
      // A failed metadata cleanup must not incorrectly report checkout failure.
      try { await clearCheckoutRequestId(accountId); } catch { /* replaced on next checkout */ }
      return order;
    }, () => setLines([]));
    return result;
  }, [perform,accountId,token]);

  const value = useMemo<CartContextValue>(() => ({
    lines, count: totalQuantity(lines), subtotal: totalPrice(lines), loading, busy, error,
    retry, clearError: () => setError(null), add, changeQuantity, remove, clear, placeOrder,
  }), [lines, loading, busy, error, retry, add, changeQuantity, remove, clear, placeOrder]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error('useCart must be used within CartProvider');
  return context;
}
