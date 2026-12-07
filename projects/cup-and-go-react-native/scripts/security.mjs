import {generateKeyPairSync,sign,verify} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {kemExperiment} from './pqc.mjs';
export function createAudit(db){
 db.exec('CREATE TABLE IF NOT EXISTS security_audit_logs(id INTEGER PRIMARY KEY, at TEXT NOT NULL, actor TEXT, role TEXT, event TEXT NOT NULL, result TEXT NOT NULL, target TEXT)');
 return (event,result,actor=null,role=null,target=null)=>db.prepare('INSERT INTO security_audit_logs(at,actor,role,event,result,target) VALUES(?,?,?,?,?,?)').run(new Date().toISOString(),actor,role,event,result,target);
}
export function createSecurity(db,signer,audit){
 db.exec('CREATE TABLE IF NOT EXISTS security_benchmarks(id INTEGER PRIMARY KEY, at TEXT NOT NULL, result TEXT NOT NULL)');
 const fail=(status,message)=>Object.assign(Error(message),{status});
 const all=()=>db.prepare('SELECT order_json FROM orders ORDER BY created_at DESC').all().map(r=>signer.inspect(JSON.parse(r.order_json))).filter(o=>o.payment);
 const brief=o=>({id:o.id,createdAt:o.createdAt,amount:o.payment.amount,verification:o.payment.verification,refundVerification:o.payment.refundVerification,method:o.payment.method,refundAmount:o.payment.refundAmount});
 const get=id=>{const row=db.prepare('SELECT order_json FROM orders WHERE id=?').get(id);if(!row)throw fail(404,'거래를 찾을 수 없어요.');const o=JSON.parse(row.order_json);if(!o.payment)throw fail(404,'결제 기록이 없어요.');return o;};
 let lastRun=0;
 return async(req,path,readBody,user)=>{
  const log=(event,result,target=null)=>audit(event,result,user.id,user.role,target);
  if(req.method==='GET'&&path==='/security/overview'){
   const rows=all(),statuses=rows.flatMap(o=>[o.payment.verification,...(o.payment.refundVerification?[o.payment.refundVerification]:[])]);
   return {total:statuses.length,valid:statuses.filter(x=>x==='valid').length,invalid:statuses.filter(x=>x==='invalid').length,unsigned:statuses.filter(x=>x==='unsigned').length,keyId:signer.keyId,publicKey:signer.publicKey};
  }
  if(req.method==='GET'&&path==='/security/receipts')return all().map(brief);
  const match=/^\/security\/receipts\/([a-zA-Z0-9-]+)$/.exec(path);
  if(req.method==='GET'&&match){const o=signer.inspect(get(match[1]));log('signature.detail','success',o.id);return {...brief(o),receipt:o.payment.receipt,refundReceipt:o.payment.refundReceipt,lines:o.lines.map(l=>({name:l.item.name,price:l.item.price,quantity:l.quantity}))};}
  if(req.method==='GET'&&path==='/security/audit-logs')return db.prepare('SELECT * FROM security_audit_logs ORDER BY id DESC LIMIT 200').all();
  if(req.method==='POST'&&['/security/verify','/security/tamper-test'].includes(path)){
   const b=await readBody(req),o=get(b.id),kind=b.kind??'payment';if(!['payment','refund'].includes(kind))throw fail(400,'서명 종류를 확인해 주세요.');
   const copy=structuredClone(o);if(path.endsWith('tamper-test')){
    if(!Number.isSafeInteger(b.amount)||b.amount<0||!Number.isInteger(b.quantity)||b.quantity<1||b.quantity>1000)throw fail(400,'테스트 값을 확인해 주세요.');
    if(kind==='refund')copy.payment.refundAmount=b.amount;else copy.payment.amount=b.amount;
    copy.lines[0].quantity=b.quantity;
   }
   const inspected=signer.inspect(copy).payment;const result=kind==='refund'?(inspected.refundVerification??'unsigned'):inspected.verification;log(path.endsWith('tamper-test')?'signature.tamper-test':'signature.verify',result,o.id);return {result,kind,originalAmount:kind==='refund'?o.payment.refundAmount:o.payment.amount,originalQuantity:o.lines[0].quantity,simulation:path.endsWith('tamper-test')};
  }
  if(req.method==='GET'&&path==='/security/benchmark')return db.prepare('SELECT at,result FROM security_benchmarks ORDER BY id DESC LIMIT 20').all().map(r=>({at:r.at,...JSON.parse(r.result)}));
  if(req.method==='POST'&&path==='/security/benchmark'){
   if(Date.now()-lastRun<10000)throw fail(429,'10초 후 다시 측정해 주세요.');lastRun=Date.now();
   const runs=30,message=Buffer.from('Cup & Go local benchmark v1'),signatures=[];
   for(const algorithm of ['ed25519','ml-dsa-65']){const {privateKey,publicKey}=generateKeyPairSync(algorithm);let s=0,v=0,bytes=0;for(let i=0;i<runs;i++){const a=performance.now(),sig=sign(null,message,privateKey),b=performance.now();if(!verify(null,message,publicKey,sig))throw Error('benchmark verification failed');s+=b-a;v+=performance.now()-b;bytes=sig.length;}signatures.push({algorithm,signMs:s/runs,verifyMs:v/runs,bytes});}
   const samples=Array.from({length:runs},kemExperiment),kem={algorithm:'ML-KEM-768',matched:samples.every(x=>x.matched),ciphertextBytes:samples[0].ciphertextBytes,...Object.fromEntries(['keygenMs','encapsulateMs','decapsulateMs'].map(k=>[k,samples.reduce((s,x)=>s+x[k],0)/runs]))};
   const result={runs,signatures,kem,node:process.version},at=new Date().toISOString();db.prepare('INSERT INTO security_benchmarks(at,result) VALUES(?,?)').run(at,JSON.stringify(result));log('benchmark.run','success');return {at,...result};
  }
  throw fail(404,'보안 API를 찾을 수 없어요.');
 };
}
