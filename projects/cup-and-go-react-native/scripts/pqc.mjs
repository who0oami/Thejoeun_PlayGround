import {generateKeyPairSync,createPrivateKey,createPublicKey,createHash,sign,verify,encapsulate,decapsulate,timingSafeEqual,randomBytes,createCipheriv,createDecipheriv,hkdfSync} from 'node:crypto';
import {performance} from 'node:perf_hooks';
// Local demo signing key persists in SQLite, encrypted with the existing external auth key.
export function createReceiptSigner(db,keyHex){
 if(!/^[a-f0-9]{64}$/i.test(keyHex))throw Error('Invalid receipt encryption key');
 const wrapping=Buffer.from(hkdfSync('sha256',Buffer.from(keyHex,'hex'),Buffer.alloc(0),'cup-go-receipt-key-v1',32));
 db.exec('CREATE TABLE IF NOT EXISTS receipt_keys(id INTEGER PRIMARY KEY CHECK(id=1), encrypted TEXT NOT NULL)');
 let row=db.prepare('SELECT encrypted FROM receipt_keys WHERE id=1').get();
 if(!row){
  const {privateKey}=generateKeyPairSync('ml-dsa-65');
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',wrapping,iv);
  const encrypted=Buffer.concat([cipher.update(privateKey.export({format:'der',type:'pkcs8'})),cipher.final()]);
  db.prepare('INSERT OR IGNORE INTO receipt_keys VALUES(1,?)').run([iv,cipher.getAuthTag(),encrypted].map(x=>x.toString('base64')).join('.'));
  row=db.prepare('SELECT encrypted FROM receipt_keys WHERE id=1').get();
 }
 const [iv,tag,data]=row.encrypted.split('.').map(x=>Buffer.from(x,'base64'));
 const decipher=createDecipheriv('aes-256-gcm',wrapping,iv);decipher.setAuthTag(tag);
 const privateKey=createPrivateKey({key:Buffer.concat([decipher.update(data),decipher.final()]),format:'der',type:'pkcs8'});
 const publicKey=createPublicKey(privateKey),publicDer=publicKey.export({format:'der',type:'spki'});
 const keyId=createHash('sha256').update(publicDer).digest('hex');
 function payload(order,kind){
  const p=order.payment;
  return Buffer.from(JSON.stringify(['cup-go-receipt-v1',kind,order.id,order.createdAt,order.count,order.subtotal,order.lines.map(l=>[l.item.id,l.item.name,l.item.price,l.quantity]),p.id,p.method,p.amount,p.currency,p.paidAt,p.mode,...(kind==='refund'?[p.status,p.refundId,p.refundAmount,p.refundedAt,order.cancelReason,order.cancelledAt]:[])]));
 }
 function issue(order,kind){return {algorithm:'ML-DSA-65',keyId,signature:sign(null,payload(order,kind),privateKey).toString('base64')};}
 function check(order,kind){
  const receipt=kind==='refund'?order.payment?.refundReceipt:order.payment?.receipt;
  if(!receipt)return 'unsigned';
  try{return receipt.algorithm==='ML-DSA-65'&&receipt.keyId===keyId&&verify(null,payload(order,kind),publicKey,Buffer.from(receipt.signature,'base64'))?'valid':'invalid';}catch{return 'invalid';}
 }
 function inspect(order){
  if(!order.payment)return order;
  const p=order.payment;
  const paymentVerification=check(order,'payment');
  const refundVerification=p.status==='refunded'||p.refundReceipt?check(order,'refund'):undefined;
  const consistent=p.amount===order.subtotal&&((order.status==='cancelled'&&p.status==='refunded')||(order.status!=='cancelled'&&p.status==='paid'&&!p.refundReceipt&&!p.refundId&&!p.refundedAt&&p.refundAmount===undefined));
  return {...order,payment:{...p,verification:consistent?paymentVerification:'invalid',...(refundVerification?{refundVerification:consistent?refundVerification:'invalid'}:{})}};
 }
 return {issue,check,inspect,keyId,publicKey:publicDer.toString('base64')};
}
// Separate in-process KEM experiment, not network transport or login protection.
export function kemExperiment(){
 const start=performance.now(),{publicKey,privateKey}=generateKeyPairSync('ml-kem-768');
 const generated=performance.now(),{sharedKey,ciphertext}=encapsulate(publicKey),encapsulated=performance.now(),received=decapsulate(privateKey,ciphertext),end=performance.now();
 const matched=timingSafeEqual(sharedKey,received);sharedKey.fill(0);received.fill(0);
 return {algorithm:'ML-KEM-768',matched,ciphertextBytes:ciphertext.length,keygenMs:generated-start,encapsulateMs:encapsulated-generated,decapsulateMs:end-encapsulated};
}
