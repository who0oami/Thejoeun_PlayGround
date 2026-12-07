import { API_BASE_URL } from './api-config';
import { getOrCreateDemoId, type DemoOrder } from './cart-api';
export async function readOrders(signal?: AbortSignal, token?:string): Promise<DemoOrder[]> {
  const controller = new AbortController();
  const abort = () => controller.abort();
  signal?.addEventListener('abort',abort,{once:true});
  if(signal?.aborted) abort();
  const timeout = setTimeout(abort,8000);
  try {
    const id = await getOrCreateDemoId();
    const res = await fetch(API_BASE_URL+'/orders',{headers:{'X-Demo-Client-Id':id,...(token?{Authorization:'Bearer '+token}:{})},signal:controller.signal});
    if(!res.ok) throw new Error('주문 내역을 불러오지 못했어요.');
    const data: unknown = await res.json();
    if(!Array.isArray(data)||!data.every(x=>x && typeof x.id==='string' && Array.isArray(x.lines) && typeof x.subtotal==='number')) throw new Error('주문 정보를 확인하지 못했어요.');
    return data as DemoOrder[];
  } finally {clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
}