import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {createMockApiServer} from '../scripts/mock-api.mjs';
test('email signup and password reset with single-use challenge and session revocation',async()=>{
 const codes=new Map();
 const server=createMockApiServer({databaseFile:':memory:',authKey:randomBytes(32).toString('hex'),adminEmail:'',adminPassword:'',emailDelivery:async({email,code,purpose})=>codes.set(email+':'+purpose,code)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const call=async(path,body,token)=>{const res=await fetch('http://127.0.0.1:'+server.address().port+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:res.status,data:await res.json()};};
 try{
  const u={email:'verify@example.test',name:'Demo',password:'old-test-password',passwordConfirmation:'old-test-password'};
  assert.equal((await call('/auth/email-code',{email:u.email,purpose:'signup'})).status,200);
  const code=codes.get(u.email+':signup');assert.match(code,/^\d{6}$/);
  assert.equal((await call('/auth/verify-email-code',{email:u.email,purpose:'signup',code:code==='000000'?'111111':'000000'})).status,400);
  assert.equal((await call('/auth/register',{...u,code})).status,400);
  const verified=await call('/auth/verify-email-code',{email:u.email,purpose:'signup',code});assert.equal(verified.status,200);
  assert.equal((await call('/auth/register',{...u,code:verified.data.proof})).status,200);
  const login=await call('/auth/login',u);assert.equal(login.status,200);
  assert.equal((await call('/auth/email-code',{email:u.email,purpose:'reset'})).status,200);
  const resetVerified=await call('/auth/verify-email-code',{email:u.email,purpose:'reset',code:codes.get(u.email+':reset')});assert.equal(resetVerified.status,200);
  const newPassword='new-test-password',reset={email:u.email,password:newPassword,passwordConfirmation:newPassword,code:resetVerified.data.proof};
  assert.equal((await call('/auth/reset-password',reset)).status,200);
  assert.equal((await call('/auth/me',undefined,login.data.token)).status,401);
  assert.equal((await call('/auth/reset-password',reset)).status,400);
  assert.equal((await call('/auth/login',u)).status,401);
  assert.equal((await call('/auth/login',{email:u.email,password:newPassword})).status,200);
 }finally{await new Promise(r=>server.close(r));}
});
