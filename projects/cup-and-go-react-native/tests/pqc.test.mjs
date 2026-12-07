import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes} from 'node:crypto';
import {createReceiptSigner,kemExperiment} from '../scripts/pqc.mjs';
test('ML-DSA receipt tamper detection, persistent key and ML-KEM shared secret',()=>{
 const db=new DatabaseSync(':memory:'),key=randomBytes(32).toString('hex');
 try{
 const signer=createReceiptSigner(db,key),order={id:'order',createdAt:'2026-12-08',count:1,subtotal:3900,status:'demo_placed',lines:[{item:{id:'croissant',name:'croissant',price:3900},quantity:1}],payment:{id:'pay',method:'card',amount:3900,currency:'KRW',status:'paid',paidAt:'2026-12-08',mode:'simulation'}};
 order.payment.receipt=signer.issue(order,'payment');
 assert.equal(signer.inspect(order).payment.verification,'valid');
 assert.equal(createReceiptSigner(db,key).check(order,'payment'),'valid');
 assert.equal(signer.check({...order,subtotal:1},'payment'),'invalid');
 assert.equal(signer.check({...order,payment:{...order.payment,amount:1}},'payment'),'invalid');
 const refund={...order,status:'cancelled',cancelReason:'QA',cancelledAt:'2026-12-09',payment:{...order.payment,status:'refunded',refundId:'refund',refundAmount:3900,refundedAt:'2026-12-09'}};
 refund.payment.refundReceipt=signer.issue(refund,'refund');
 assert.equal(signer.inspect(refund).payment.refundVerification,'valid');
 assert.equal(signer.check({...refund,payment:{...refund.payment,refundAmount:1}},'refund'),'invalid');
 assert.equal(kemExperiment().matched,true);
 }finally{db.close();}
});
