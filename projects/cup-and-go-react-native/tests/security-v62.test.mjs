import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createAuth} from '../scripts/auth.mjs';
import {createMockApiServer} from '../scripts/mock-api.mjs';
test('legacy schema migration preserves account rows and customer session, revokes store sessions',async()=>{
 const db=new DatabaseSync(':memory:');
 try{
 db.exec("CREATE TABLE users(id TEXT PRIMARY KEY,email_index TEXT UNIQUE NOT NULL,email_enc TEXT NOT NULL,name_enc TEXT NOT NULL,salt TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('customer','admin')),created_at TEXT NOT NULL); CREATE TABLE sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL); CREATE TABLE orders(id TEXT PRIMARY KEY,client_id TEXT,order_json TEXT); INSERT INTO users VALUES('c','cidx','enc-email','enc-name','salt','hash','customer','date'),('a','aidx','enc-email2','enc-name2','salt2','hash2','admin','date'); INSERT INTO sessions VALUES('customer-token','c',9999999999999),('admin-token','a',9999999999999); INSERT INTO orders VALUES('o','acct_c','{}');");
 const before=db.prepare('SELECT * FROM users ORDER BY id').all(),orders=db.prepare('SELECT * FROM orders').all();
 const auth=createAuth(db,randomBytes(32).toString('hex'),'','',async()=>{},{securityEmail:'security@example.test',securityPassword:'demo-security-password'});await auth.ready;
 assert.deepEqual(db.prepare("SELECT * FROM users WHERE role!='security_admin' ORDER BY id").all(),before);assert.deepEqual(db.prepare('SELECT * FROM orders').all(),orders);assert.equal(db.prepare('SELECT user_id FROM sessions').get().user_id,'c');assert.equal(db.prepare("SELECT role FROM users WHERE role='security_admin'").get().role,'security_admin');assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
 }finally{db.close();}
});
test('MFA, RBAC, signature isolation, tamper simulation, benchmark and audit',async()=>{
 const codes=new Map(),server=createMockApiServer({databaseFile:':memory:',authKey:randomBytes(32).toString('hex'),adminEmail:'store@example.test',adminPassword:'demo-store-password',securityEmail:'security@example.test',securityPassword:'demo-security-password',emailDelivery:async({email,purpose,code})=>codes.set(email+':'+purpose,code)});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const call=async(path,method='GET',body,token)=>{const res=await fetch('http://127.0.0.1:'+server.address().port+path,{method,headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:body===undefined?undefined:JSON.stringify(body)});return {status:res.status,data:await res.json()};};
 try{
 const customer={email:'customer@example.test',name:'QA',password:'demo-customer-password',passwordConfirmation:'demo-customer-password'};
 assert.equal((await call('/auth/email-code','POST',{email:customer.email,purpose:'signup'})).status,200);
 const proof=(await call('/auth/verify-email-code','POST',{email:customer.email,purpose:'signup',code:codes.get(customer.email+':signup')})).data.proof;
 const reg=await call('/auth/register','POST',{...customer,code:proof,role:'security_admin'});assert.equal(reg.data.user.role,'customer');
 const c=(await call('/auth/login','POST',customer)).data.token;
 const a=await call('/admin/login','POST',{email:'store@example.test',password:'demo-store-password'});assert.equal(a.data.token,undefined);
 const bad=await call('/admin/mfa','POST',{challenge:a.data.challenge,code:codes.get('store@example.test:mfa-admin')==='000000'?'111111':'000000'});assert.equal(bad.status,400);
 const am={challenge:a.data.challenge,code:codes.get('store@example.test:mfa-admin')};
 const store=(await call('/admin/mfa','POST',am)).data.token;assert.ok(store);
 assert.equal((await call('/admin/mfa','POST',am)).status,401);
 const s=await call('/security/login','POST',{email:'security@example.test',password:'demo-security-password'});assert.equal(s.data.token,undefined);
 const sec=(await call('/security/mfa','POST',{challenge:s.data.challenge,code:codes.get('security@example.test:mfa-security_admin')})).data.token;assert.ok(sec);
 for(const token of [c,store]){assert.equal((await call('/security/overview','GET',undefined,token)).status,403);assert.equal((await call('/auth-pqc/public-key','GET',undefined,token)).status,403);}
 assert.equal((await call('/admin/orders','GET',undefined,sec)).status,403);assert.equal((await call('/admin/customers','GET',undefined,sec)).status,403);assert.equal((await call('/orders','GET',undefined,sec)).status,403);
 const menu=(await call('/menu')).data,price=menu.find(x=>x.id==='latte').price;
 const order=(await call('/orders','POST',{requestId:'security-test-123',items:[{itemId:'latte',quantity:1}],payment:{method:'card',scenario:'success',expectedAmount:price}},c)).data.order;assert.ok(order.id);
 const detail=(await call('/security/receipts/'+order.id,'GET',undefined,sec)).data;assert.equal(detail.receipt.algorithm,'ML-DSA-65');assert.equal(detail.customerName,undefined);
 const storeOrder=(await call('/admin/orders','GET',undefined,store)).data[0];assert.equal(storeOrder.payment.receipt,undefined);
 const original=(await call('/security/verify','POST',{id:order.id},sec)).data;assert.equal(original.result,'valid');
 const tamper=(await call('/security/tamper-test','POST',{id:order.id,amount:price+1,quantity:1},sec)).data;assert.equal(tamper.result,'invalid');
 assert.equal((await call('/security/verify','POST',{id:order.id},sec)).data.result,'valid');
 assert.equal((await call('/admin/orders/'+order.id,'DELETE',{reason:'unauthorized'},sec)).status,403);
 assert.equal((await call('/admin/orders/'+order.id,'DELETE',{reason:'refund'},store)).status,200);
 assert.equal((await call('/security/receipts/'+order.id,'GET',undefined,sec)).data.refundReceipt.algorithm,'ML-DSA-65');
 const bench=(await call('/security/benchmark','POST',{},sec)).data;assert.equal(bench.kem.matched,true);assert.equal(bench.signatures.length,2);assert.equal((await call('/security/benchmark','GET',undefined,sec)).data.length,1);
 const audit=(await call('/security/audit-logs','GET',undefined,sec)).data;assert.ok(audit.some(x=>x.event==='access.denied'));assert.ok(audit.some(x=>x.event==='signature.tamper-test'&&x.result==='invalid'));assert.ok(audit.some(x=>x.event==='login.mfa'&&x.result==='success'));
 }finally{await new Promise(r=>server.close(r));}
});
