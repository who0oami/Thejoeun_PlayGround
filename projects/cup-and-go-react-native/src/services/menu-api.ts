import type { MenuItem } from '@/types/menu';
import { API_BASE_URL } from './api-config';

const DEBUG_QUERY = process.env.EXPO_PUBLIC_API_DEBUG_ERROR === '1' ? '?fail=1' : '';

export async function getMenu(signal?: AbortSignal): Promise<MenuItem[]> {
  const controller = new AbortController();
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${API_BASE_URL}/menu${DEBUG_QUERY}`, { signal: controller.signal });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data: unknown = await response.json();
    if (!Array.isArray(data) || !data.every((entry) =>
      typeof entry === 'object' && entry !== null &&
      typeof entry.id === 'string' && typeof entry.price === 'number' &&
      typeof entry.name === 'string')) {
      throw new Error('메뉴 데이터 형식이 올바르지 않아요.');
    }
    return data as MenuItem[];
  } catch (error) {
    if (signal?.aborted) throw error;
    if (controller.signal.aborted) throw new Error('요청 시간이 초과됐어요. 다시 시도해 주세요.');
    if (error instanceof Error && error.message.startsWith('HTTP')) {
      throw new Error('메뉴를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.');
    }
    if (error instanceof Error && error.message.includes('형식')) throw error;
    throw new Error('서버에 연결할 수 없어요. API 실행 상태를 확인해 주세요.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', onAbort);
  }
}
