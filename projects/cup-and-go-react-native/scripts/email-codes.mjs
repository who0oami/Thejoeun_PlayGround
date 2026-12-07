import {randomInt,randomBytes,createHmac,timingSafeEqual} from 'node:crypto';
// Explicit local test delivery or HTTPS transactional email API. Never return codes to clients.
export function createEmailDelivery(){
 if(process.env.CUP_EMAIL_MODE==='console'){
  if(process.env.CUP_API_HOST&&process.env.CUP_API_HOST!=='127.0.0.1')throw Error('Console email mode requires loopback');
  return async ({email,code,purpose})=>console.info('[LOCAL TEST EMAIL]',purpose,email,code);
 }
 const apiKey=process.env.CUP_RESEND_API_KEY,from=process.env.CUP_EMAIL_FROM;
 if(!apiKey||!from)return async()=>{throw Object.assign(Error('이메일 발송 환경이 설정되지 않았어요.'),{status:503});};
 return async ({email,code,purpose})=>{
  const res=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+apiKey,'Content-Type':'application/json'},body:JSON.stringify({from,to:[email],subject:purpose.startsWith('mfa-')?'Cup & Go 관리자 로그인 인증':purpose==='signup'?'Cup & Go 회원가입 인증':'Cup & Go 비밀번호 재설정',text:'인증번호: '+code+' (10분 이내 사용, 타인에게 공유하지 마세요.)'}),signal:AbortSignal.timeout(8000)});
  if(!res.ok)throw Object.assign(Error('이메일을 발송하지 못했어요. 잠시 후 다시 시도해 주세요.'),{status:503});
 };
}
export function createCodes(db,key,deliver){
 db.exec('CREATE TABLE IF NOT EXISTS email_codes(email_index TEXT NOT NULL,purpose TEXT NOT NULL,mac TEXT NOT NULL,expires INTEGER NOT NULL,sent INTEGER NOT NULL,attempts INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(email_index,purpose));');
 db.exec('CREATE TABLE IF NOT EXISTS email_proofs(email_index TEXT NOT NULL,purpose TEXT NOT NULL,mac TEXT NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(email_index,purpose));');
 const clearProof=db.prepare('DELETE FROM email_proofs WHERE email_index=? AND purpose=?');
 const mac=(id,purpose,code)=>createHmac('sha256',key).update(JSON.stringify([id,purpose,code])).digest('hex');
 const find=db.prepare('SELECT * FROM email_codes WHERE email_index=? AND purpose=?');
 const remove=db.prepare('DELETE FROM email_codes WHERE email_index=? AND purpose=?');
 const fail=(status,message)=>Object.assign(Error(message),{status});
 async function issue(id,email,purpose,eligible){
  const now=Date.now(),old=find.get(id,purpose);
  if(old&&now-old.sent<60000)throw fail(429,'60초 후 다시 요청해 주세요.');
  db.prepare('DELETE FROM email_codes WHERE expires<=?').run(now);
  db.prepare('DELETE FROM email_proofs WHERE expires<=?').run(now);
  clearProof.run(id,purpose);
  const code=String(randomInt(0,1000000)).padStart(6,'0'),signature=mac(id,purpose,code);
  db.prepare('INSERT OR REPLACE INTO email_codes VALUES (?,?,?,?,?,0)').run(id,purpose,signature,now+600000,now);
  // An ineligible reset uses the same response and a decoy challenge; it never sends email.
  if(eligible){try{await deliver({email,code,purpose});}catch(e){db.prepare('DELETE FROM email_codes WHERE email_index=? AND purpose=? AND mac=?').run(id,purpose,signature);throw e;}}
  return {ok:true};
 }
 function consume(id,purpose,code,eligible=true){
  const row=find.get(id,purpose);
  if(!row||row.expires<=Date.now()||row.attempts>=5)throw fail(400,'인증번호가 만료됐거나 시도 횟수를 초과했어요. 다시 요청해 주세요.');
  const valid=typeof code==='string'&&/^\d{6}$/.test(code)&&timingSafeEqual(Buffer.from(row.mac,'hex'),Buffer.from(mac(id,purpose,code),'hex'));
  if(!valid||!eligible){db.prepare('UPDATE email_codes SET attempts=attempts+1 WHERE email_index=? AND purpose=?').run(id,purpose);throw fail(400,'인증번호가 올바르지 않아요.');}
  remove.run(id,purpose);
 }
 function verify(id,purpose,code,eligible){
  const row=find.get(id,purpose);
  consume(id,purpose,code,eligible);
  // Keep the resend cooldown even after successful verification.
  db.prepare('INSERT INTO email_codes VALUES (?,?,?,?,?,5)').run(id,purpose,row.mac,row.expires,row.sent);
  const proof=randomBytes(32).toString('hex');
  db.prepare('INSERT OR REPLACE INTO email_proofs VALUES (?,?,?,?)').run(id,purpose,mac(id,purpose,proof),row.expires);
  return {proof,expires:row.expires};
 }
 function consumeProof(id,purpose,proof){
  const row=db.prepare('SELECT * FROM email_proofs WHERE email_index=? AND purpose=?').get(id,purpose);
  if(!row||row.expires<=Date.now()||typeof proof!=='string'||!/^[a-f0-9]{64}$/.test(proof)||!timingSafeEqual(Buffer.from(row.mac,'hex'),Buffer.from(mac(id,purpose,proof),'hex')))throw fail(400,'이메일 인증을 다시 완료해 주세요.');
  clearProof.run(id,purpose);
 }
 return {issue,verify,consumeProof};
}
