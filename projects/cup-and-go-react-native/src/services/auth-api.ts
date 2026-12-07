import { API_BASE_URL } from './api-config';
export type User = { id:string; name:string; email:string; role:'customer'|'admin'; createdAt:string };
export type Session = {user:User;token:string;expires:number};
export class AuthError extends Error { constructor(public status:number,message:string){super(message);} }
export async function authRequest<T>(path:string,method='GET',body?:unknown,token?:string):Promise<T>{
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),10000);
 try{
  const res=await fetch(API_BASE_URL+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body),signal:controller.signal});
  const data=await res.json();
  if(!res.ok)throw new AuthError(res.status,data.message??'요청에 실패했어요.');
  return data as T;
 }catch(error){if(error instanceof AuthError)throw error;throw new Error('서버에 연결하지 못했어요. 연결 상태를 확인하고 다시 시도해 주세요.');}finally{clearTimeout(timeout);}
}
