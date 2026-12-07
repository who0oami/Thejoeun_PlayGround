import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createMockApiServer} from '../scripts/mock-api.mjs';
test('account authentication, roles, order isolation and logout',async()=>{
 const delivered=new Map();
 const server=createMockApiServer({databaseFile:':memory:',authKey:randomBytes(32).toString('hex'),adminEmail:'admin@example.test',adminPassword:'demo-admin-password',emailDelivery:async({email,code,purpose})=>delivered.set(email+':'+purpose,code)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const base='http://127.0.0.1:'+server.address().port;
 const call=async(path,method='GET',body,token)=>{const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
 try{
 const a={email:'a@example.test',name:'A',password:'demo-customer-password',passwordConfirmation:'demo-customer-password'},b={...a,email:'b@example.test',name:'B'};
 assert.equal((await call('/auth/register','POST',{...a,passwordConfirmation:'mismatch-password'})).status,400);
 assert.equal((await call('/auth/register','POST',{...a,passwordConfirmation:undefined})).status,400);
 assert.equal((await call('/auth/register','POST',a)).status,400);
 for(const u of [a,b]){assert.equal((await call('/auth/email-code','POST',{email:u.email,purpose:'signup'})).status,200);const verified=await call('/auth/verify-email-code','POST',{email:u.email,purpose:'signup',code:delivered.get(u.email+':signup')});assert.equal(verified.status,200);assert.equal((await call('/auth/register','POST',{...u,code:verified.data.proof})).status,200);}
 const ta=(await call('/auth/login','POST',a)).data.token,tb=(await call('/auth/login','POST',b)).data.token;
 assert.ok(ta&&tb);
 assert.equal((await call('/orders')).status,401);
 assert.equal((await call('/admin/customers','GET',undefined,ta)).status,403);
 const o=await call('/orders','POST',{requestId:'test-request-123',items:[{itemId:'latte',quantity:1}]},ta);
 assert.equal(o.status,201);
 assert.equal((await call('/orders/'+o.data.order.id,'GET',undefined,tb)).status,404);
 assert.equal((await call('/orders','GET',undefined,tb)).data.length,0);
 const admin=await call('/admin/login','POST',{email:'admin@example.test',password:'demo-admin-password'});
 assert.equal(admin.status,200);
 assert.equal((await call('/admin/customers','GET',undefined,admin.data.token)).data.length,2);
 assert.equal((await call('/auth/logout','POST',undefined,ta)).status,200);
 assert.equal((await call('/orders','GET',undefined,ta)).status,401);
 }finally{await new Promise(r=>server.close(r));}
});
