import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { useAuth } from '@/context/auth-context';
import { readOrders } from '@/services/order-api';
import type { DemoOrder } from '@/services/cart-api';

export function useOrders() {
  const token=useAuth().session?.token;
  const [orders, setOrders] = useState<DemoOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const refreshRef = useRef<(() => void) | null>(null);

  useFocusEffect(useCallback(() => {
    let active = true;
    let controller: AbortController | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      clearTimeout(timer);
      controller?.abort();
      const request = new AbortController();
      controller = request;
      const isCurrent = () => active && controller === request && !request.signal.aborted;
      try {
        const result = await readOrders(request.signal,token);
        if (isCurrent()) { setOrders(result); setError(false); }
      } catch {
        if (isCurrent()) setError(true);
      } finally {
        if (isCurrent()) {
          setLoading(false);
          timer = setTimeout(() => { void refresh(); }, 5000);
        }
      }
    }

    refreshRef.current = () => { void refresh(); };
    void refresh();
    return () => {
      active = false;
      refreshRef.current = null;
      controller?.abort();
      clearTimeout(timer);
    };
  }, [token]));

  const retry = useCallback(() => {
    setLoading(true);
    setError(false);
    refreshRef.current?.();
  }, []);

  return { orders, loading, error, retry };
}
