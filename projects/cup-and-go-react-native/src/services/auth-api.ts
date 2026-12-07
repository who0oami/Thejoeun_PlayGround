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
 }finally{clearTimeout(timeout);}
}
