import { randomBytes, randomUUID, scrypt, timingSafeEqual, createHash, createHmac, createCipheriv, createDecipheriv } from 'node:crypto';
import {createCodes,createEmailDelivery} from './email-codes.mjs';
import { promisify } from 'node:util';
const derive=promisify(scrypt);
const digest=value=>createHash('sha256').update(value).digest('hex');
const fail=(status,message)=>Object.assign(new Error(message),{status});
const normalize=value=>typeof value==='string'?value.trim().toLowerCase():'';
export function createAuth(db, keyHex, adminEmail, adminPassword, deliver = createEmailDelivery()) {
  if (!/^[a-f0-9]{64}$/i.test(keyHex??'')) throw Error('CUP_AUTH_KEY must be 64 hex characters');
  const key=Buffer.from(keyHex,'hex');
  const lookupKey=createHmac('sha256',key).update('cup-go-email-index-v1').digest();
  const encKey=createHmac('sha256',key).update('cup-go-pii-v1').digest();
  const index=email=>createHmac('sha256',lookupKey).update(email).digest('hex');
  function encrypt(value,id,field) {
    const iv=randomBytes(12), cipher=createCipheriv('aes-256-gcm',encKey,iv);
    cipher.setAAD(Buffer.from(id+':'+field));
    const data=Buffer.concat([cipher.update(value,'utf8'),cipher.final()]);
    return [iv,cipher.getAuthTag(),data].map(b=>b.toString('base64')).join('.');
  }
  function decrypt(value,id,field) {
    const [iv,tag,data]=value.split('.').map(x=>Buffer.from(x,'base64'));
    const cipher=createDecipheriv('aes-256-gcm',encKey,iv);
    cipher.setAAD(Buffer.from(id+':'+field));cipher.setAuthTag(tag);
    return Buffer.concat([cipher.update(data),cipher.final()]).toString('utf8');
  }
  db.exec(`CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,email_index TEXT UNIQUE NOT NULL,email_enc TEXT NOT NULL,name_enc TEXT NOT NULL,salt TEXT NOT NULL,password_hash TEXT NOT NULL,role TEXT NOT NULL CHECK(role IN ('customer','admin')),created_at TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,user_id TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);`);
  const codes=createCodes(db,createHmac('sha256',key).update('cup-go-email-code-v1').digest(),deliver);
  const publicUser=u=>({id:u.id,email:decrypt(u.email_enc,u.id,'email'),name:decrypt(u.name_enc,u.id,'name'),role:u.role,createdAt:u.created_at});
  async function hash(password,salt){return Buffer.from(await derive(password,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024}));}
  function validate(email,password,name) {
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||typeof password!=='string'||password.length<12||password.length>128||typeof name!=='string'||!name.trim()||name.length>80)throw fail(400,'이메일, 이름과 12~128자 비밀번호를 확인해 주세요.');
  }
  async function register(body,role='customer'){
    const email=normalize(body.email),name=typeof body.name==='string'?body.name.trim():'',password=body.password;
    validate(email,password,name);
    if(role==='customer' && (typeof body.passwordConfirmation!=='string'||body.passwordConfirmation!==password))throw fail(400,'비밀번호 확인이 일치하지 않아요.');
    if(role==='customer'){
      if(db.prepare('SELECT id FROM users WHERE email_index=?').get(index(email)))throw fail(409,'이미 등록된 이메일입니다.');
      codes.consumeProof(index(email),'signup',body.code);
    }
    const id=randomUUID(),salt=randomBytes(16),h=await hash(password,salt);
    try{db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?,?)').run(id,index(email),encrypt(email,id,'email'),encrypt(name,id,'name'),salt.toString('hex'),h.toString('hex'),role,new Date().toISOString());}
    catch(e){if(String(e.message).includes('UNIQUE'))throw fail(409,'이미 등록된 이메일입니다.');throw e;}
    return publicUser(db.prepare('SELECT * FROM users WHERE id=?').get(id));
  }
  const ready=(async()=>{if(adminEmail||adminPassword){const email=normalize(adminEmail);validate(email,adminPassword,'관리자');const existing=db.prepare('SELECT role FROM users WHERE email_index=?').get(index(email));if(existing&&existing.role!=='admin')throw Error('Admin email already belongs to a customer');if(!existing)await register({email,password:adminPassword,name:'관리자'},'admin');}})();
  const attempts=new Map(); let hashing=0;
  async function limited(req,fn){
    const now=Date.now(),ip=req.socket.remoteAddress??'unknown';
    for(const [k,v] of attempts)if(v.until<=now)attempts.delete(k);
    const a=attempts.get(ip)??{count:0,until:now+60000};
    if(a.count>=12||hashing>=2||(!attempts.has(ip)&&attempts.size>=1000))throw fail(429,'잠시 후 다시 시도해 주세요.');
    a.count++;attempts.set(ip,a);hashing++;try{return await fn();}finally{hashing--;}
  }
  function session(req,role){
    const token=/^Bearer ([a-f0-9]{64})$/.exec(String(req.headers.authorization??''))?.[1];
    const row=token&&db.prepare('SELECT users.* FROM sessions JOIN users ON users.id=sessions.user_id WHERE token_hash=? AND expires>?').get(digest(token),Date.now());
    if(!row)throw fail(401,'로그인이 필요해요.');
    if(role&&row.role!==role)throw fail(403,'접근 권한이 없어요.');
    return publicUser(row);
  }
  async function handle(req,path,readBody){
    await ready;
    if(path==='/auth/email-code'&&req.method==='POST')return limited(req,async()=>{
      const b=await readBody(req),email=normalize(b.email),purpose=b.purpose;
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!['signup','reset'].includes(purpose))throw fail(400,'이메일과 인증 목적을 확인해 주세요.');
      const user=db.prepare('SELECT role FROM users WHERE email_index=?').get(index(email));
      if(purpose==='signup'&&user)throw fail(409,'이미 등록된 이메일입니다.');
      return codes.issue(index(email),email,purpose,purpose==='signup'||user?.role==='customer');
    });
    if(path==='/auth/verify-email-code'&&req.method==='POST')return limited(req,async()=>{
      const b=await readBody(req),email=normalize(b.email),purpose=b.purpose;
      if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254||!['signup','reset'].includes(purpose))throw fail(400,'이메일과 인증 목적을 확인해 주세요.');
      const user=db.prepare('SELECT role FROM users WHERE email_index=?').get(index(email));
      return codes.verify(index(email),purpose,b.code,purpose==='signup'?!user:user?.role==='customer');
    });
    if(path==='/auth/reset-password'&&req.method==='POST')return limited(req,async()=>{
      const b=await readBody(req),email=normalize(b.email);
      validate(email,b.password,'reset');
      if(b.password!==b.passwordConfirmation)throw fail(400,'비밀번호 확인이 일치하지 않아요.');
      const row=db.prepare("SELECT id FROM users WHERE email_index=? AND role='customer'").get(index(email));
      if(!row)throw fail(400,'이메일 인증을 다시 완료해 주세요.');
      codes.consumeProof(index(email),'reset',b.code);
      const salt=randomBytes(16),h=await hash(b.password,salt);
      db.exec('BEGIN IMMEDIATE');
      try{db.prepare('UPDATE users SET salt=?,password_hash=? WHERE id=?').run(salt.toString('hex'),h.toString('hex'),row.id);db.prepare('DELETE FROM sessions WHERE user_id=?').run(row.id);db.exec('COMMIT');}catch(e){db.exec('ROLLBACK');throw e;}
      return {ok:true};
    });
    if(path==='/auth/register'&&req.method==='POST')return limited(req,async()=>({user:await register(await readBody(req))}));
    if(['/auth/login','/admin/login'].includes(path)&&req.method==='POST')return limited(req,async()=>{
      const b=await readBody(req),email=normalize(b.email),password=b.password;
      if(typeof password!=='string'||password.length>128||email.length>254)throw fail(401,'로그인 정보를 확인해 주세요.');
      const row=db.prepare('SELECT * FROM users WHERE email_index=?').get(index(email));
      const actual=await hash(password,row?Buffer.from(row.salt,'hex'):Buffer.alloc(16));
      const expected=row?Buffer.from(row.password_hash,'hex'):Buffer.alloc(64);
      if(!timingSafeEqual(actual,expected)||!row||row.role!==(path==='/admin/login'?'admin':'customer'))throw fail(401,'로그인 정보를 확인해 주세요.');
      const token=randomBytes(32).toString('hex'),expires=Date.now()+8*3600000;
      db.prepare('DELETE FROM sessions WHERE expires<=?').run(Date.now());
      db.prepare('INSERT INTO sessions VALUES (?,?,?)').run(digest(token),row.id,expires);
      return {user:publicUser(row),token,expires};
    });
    if(path==='/auth/me'&&req.method==='GET')return {user:session(req)};
    if(path==='/auth/logout'&&req.method==='POST'){session(req);db.prepare('DELETE FROM sessions WHERE token_hash=?').run(digest(req.headers.authorization.slice(7)));return {ok:true};}
    if(path==='/admin/customers'&&req.method==='GET'){session(req,'admin');return db.prepare("SELECT * FROM users WHERE role='customer' ORDER BY created_at DESC").all().map(u=>{const p=publicUser(u);const orders=db.prepare('SELECT order_json FROM orders WHERE client_id=?').all('acct_'+p.id).map(x=>JSON.parse(x.order_json));return {id:p.id,name:p.name,email:p.email.replace(/^(.{1,2})[^@]*@/,'$1***@'),createdAt:p.createdAt,orderCount:orders.length,orderTotal:orders.filter(o=>o.status!=='cancelled').reduce((s,o)=>s+o.subtotal,0)};});}
    throw fail(405,'지원하지 않는 요청이에요.');
  }
  function customerName(clientId){if(!clientId.startsWith('acct_'))return null;const u=db.prepare('SELECT id,name_enc FROM users WHERE id=?').get(clientId.slice(5));return u?decrypt(u.name_enc,u.id,'name'):null;}
  return {handle,session,ready,customerName};
}
