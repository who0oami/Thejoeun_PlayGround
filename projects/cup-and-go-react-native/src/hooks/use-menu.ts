import { useCallback, useEffect, useState } from 'react';

import { getMenu } from '@/services/menu-api';
import type { MenuItem } from '@/types/menu';

type MenuState = {
  items: MenuItem[];
  loading: boolean;
  error: string | null;
};

export function useMenu() {
  const [requestId, setRequestId] = useState(0);
  const [state, setState] = useState<MenuState>({ items: [], loading: true, error: null });

  useEffect(() => {
    const controller = new AbortController();
    getMenu(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) setState({ items, loading: false, error: null });
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setState((current) => ({
            ...current,
            loading: false,
            error: error instanceof Error ? error.message : '알 수 없는 오류가 발생했어요.',
          }));
        }
      });
    return () => controller.abort();
  }, [requestId]);

  const retry = useCallback(() => {
    setState((current) => ({ ...current, loading: true, error: null }));
    setRequestId((id) => id + 1);
  }, []);
  return { ...state, retry };
}
