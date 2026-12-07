import {createContext,useContext,useState,useRef,useEffect,type PropsWithChildren} from 'react';
import {authRequest,AuthError,type Session} from '@/services/auth-api';
type AuthValue={session:Session|null; login:(email:string,password:string)=>Promise<void>;register:(name:string,email:string,password:string,confirmation:string,code:string)=>Promise<void>;logout:()=>Promise<void>};
const AuthContext=createContext<AuthValue|null>(null);
export function AuthProvider({children}:PropsWithChildren){
 const [session,setSession]=useState<Session|null>(null);
 const busy=useRef(false);
 useEffect(()=>{if(!session)return;const t=setTimeout(()=>setSession(null),Math.max(0,session.expires-Date.now()));return()=>clearTimeout(t);},[session]);
 async function login(email:string,password:string){if(busy.current)throw Error('잠시만 기다려 주세요.');busy.current=true;try{const s=await authRequest<Session>('/auth/login','POST',{email,password});if(s.user.role!=='customer')throw Error('고객 계정으로 로그인해 주세요.');setSession(s);}finally{busy.current=false;}}
 async function register(name:string,email:string,password:string,confirmation:string,code:string){await authRequest('/auth/register','POST',{name,email,password,passwordConfirmation:confirmation,code});}
 async function logout(){if(!session)return;if(busy.current)return;busy.current=true;try{await authRequest('/auth/logout','POST',undefined,session.token);setSession(null);}catch(e){if(e instanceof AuthError&&e.status===401)setSession(null);else throw e;}finally{busy.current=false;}}
 return <AuthContext.Provider value={{session,login,register,logout}}>{children}</AuthContext.Provider>;
}
export function useAuth(){const value=useContext(AuthContext);if(!value)throw Error('AuthProvider is missing');return value;}
