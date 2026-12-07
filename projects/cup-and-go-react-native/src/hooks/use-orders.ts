import { useFocusEffect } from 'expo-router';
import { useCallback,useState } from 'react';
import { readOrders } from '@/services/order-api';
import type { DemoOrder } from '@/services/cart-api';
export function useOrders(){
  const [orders,setOrders]=useState<DemoOrder[]>([]);
  const [loading,setLoading]=useState(true);
  const [error,setError]=useState(false);
  const [revision,setRevision]=useState(0);
  useFocusEffect(useCallback(()=>{
    const controller=new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function refresh(){
      try{const result=await readOrders(controller.signal);if(!controller.signal.aborted){setOrders(result);setError(false);}}
      catch{if(!controller.signal.aborted)setError(true);}
      finally{if(!controller.signal.aborted){setLoading(false);timer=setTimeout(()=>{void refresh();},5000);}}
    }
    void refresh();
    return ()=>{controller.abort();clearTimeout(timer);};
  },[revision]));
  const retry=useCallback(()=>{setLoading(true);setError(false);setRevision(x=>x+1);},[]);
  return {orders,loading,error,retry};
}