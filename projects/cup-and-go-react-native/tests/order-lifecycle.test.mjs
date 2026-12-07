import assert from 'node:assert/strict';
import {once} from 'node:events';
import test from 'node:test';
import {createMockApiServer} from '../scripts/mock-api.mjs';
test('order lifecycle and authorization',async()=>{
 const token='test-local-admin-123',server=createMockApiServer({databaseFile:':memory:',adminToken:token});
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const base='http://127.0.0.1:'+server.address().port;
 const client={'Content-Type':'application/json','X-Demo-Client-Id':'test_client_01'},admin={'Content-Type':'application/json',Authorization:'Bearer '+token};
 const req=(p,method='GET',body,headers=client)=>fetch(base+p,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});
 try{
 const menu=await(await req('/menu?delay=0')).json(),payload={requestId:'request_life_01',items:[{itemId:menu[0].id,quantity:2}]};
 const created=await req('/orders','POST',payload);assert.equal(created.status,201);const {order}=await created.json(),p='/orders/'+order.id,a='/admin'+p;
 assert.equal((await req(p)).status,200);assert.equal((await req(p,'GET',undefined,{'X-Demo-Client-Id':'other_client_01'})).status,404);
 assert.equal((await req(p,'DELETE',{reason:'user'})).status,403);assert.equal((await req(a,'DELETE',{reason:'unauthorized'})).status,401);
 assert.equal((await req(a,'PATCH',{status:'completed'},admin)).status,409);
 for(const status of ['preparing','ready','completed']){assert.equal((await req(a,'PATCH',{status},admin)).status,200);assert.equal((await(await req(p)).json()).status,status);}
 assert.equal((await req(p,'DELETE',{reason:'user'})).status,403);assert.equal((await req(a,'DELETE',{},admin)).status,400);assert.equal((await req(a,'DELETE',{reason:'매장 요청'},admin)).status,200);
 const cancelled=await(await req(p)).json();assert.equal(cancelled.status,'cancelled');assert.equal(cancelled.cancelReason,'매장 요청');assert.equal(cancelled.history.length,5);
 assert.equal((await req(a,'PATCH',{status:'preparing'},admin)).status,409);assert.equal((await(await req('/orders','POST',payload)).json()).order.status,'cancelled');assert.equal((await(await req('/admin/orders','GET',undefined,admin)).json()).length,1);
 }finally{await new Promise((resolve,reject)=>server.close(e=>e?reject(e):resolve()));}
});