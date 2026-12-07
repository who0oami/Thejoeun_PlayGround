// This is a local learning-only server, not an internet-exposed checkout backend.
// Node.js 22.13+ includes node:sqlite (experimental in Node 22).
import {createAudit,createSecurity} from './security.mjs';
import {createReceiptSigner} from './pqc.mjs';
import { createAuth } from './auth.mjs';
import { createServer } from 'node:http';
import { randomUUID, timingSafeEqual } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

const menuFile = new URL('../data/menu.json', import.meta.url);
const defaultDbFile = new URL('../data/demo-orders.db', import.meta.url);
const MAX_BODY_BYTES = 16_384;
const MAX_QUANTITY = 20;
const MAX_ITEMS = 30;
const PAYMENT_METHODS = new Set(['card','kakao','naver']);

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function send(res, code, data) {
  res.writeHead(code);
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new ApiError(413, '요청 본문이 너무 커요.');
    chunks.push(chunk);
  }
  let body;
  try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new ApiError(400, '올바른 JSON 본문이 필요해요.'); }
  if (!body || Array.isArray(body) || typeof body !== 'object') {
    throw new ApiError(400, 'JSON 객체만 전송할 수 있어요.');
  }
  return body;
}

function clientKey(req) {
  const id = req.headers['x-demo-client-id'];
  if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{8,80}$/.test(id)) {
    throw new ApiError(400, '유효한 X-Demo-Client-Id 헤더가 필요해요.');
  }
  return id;
}

function validQty(value) {
  if (!Number.isInteger(value) || value < 1 || value > MAX_QUANTITY) {
    throw new ApiError(400, '수량은 1~20의 정수여야 해요.');
  }
  return value;
}

function validateItems(items, menuById) {
  if (!Array.isArray(items) || items.length === 0 || items.length > MAX_ITEMS) {
    throw new ApiError(422, '한 번의 주문에는 1~30종의 메뉴가 필요해요.');
  }
  const seen = new Set();
  return items.map(line => {
    if (!line || typeof line !== 'object' || typeof line.itemId !== 'string' ||
        !menuById.has(line.itemId) || seen.has(line.itemId)) {
      throw new ApiError(422, '주문 메뉴가 중복됐거나 존재하지 않아요.');
    }
    seen.add(line.itemId);
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > MAX_QUANTITY) {
      throw new ApiError(422, '주문 수량은 1~20의 정수여야 해요.');
    }
    return { itemId: line.itemId, quantity: line.quantity };
  });
}

function snapshot(items, menuById) {
  const lines = items.map(line => ({ item: menuById.get(line.itemId), quantity: line.quantity }));
  return {
    lines,
    count: lines.reduce((sum, line) => sum + line.quantity, 0),
    subtotal: lines.reduce((sum, line) => sum + line.item.price * line.quantity, 0),
  };
}

/** @param {{ databaseFile?: string | URL }} [options] */
export function createMockApiServer({ databaseFile = defaultDbFile, adminToken = process.env.CUP_ADMIN_TOKEN ?? '', authKey = process.env.CUP_AUTH_KEY, adminEmail = process.env.CUP_ADMIN_EMAIL, adminPassword = process.env.CUP_ADMIN_PASSWORD, emailDelivery,securityEmail=process.env.CUP_SECURITY_EMAIL,securityPassword=process.env.CUP_SECURITY_PASSWORD } = {}) {
  const path = databaseFile === ':memory:' ? ':memory:' :
    databaseFile instanceof URL ? fileURLToPath(databaseFile) : databaseFile;
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY NOT NULL,
      client_id TEXT NOT NULL,
      request_id TEXT NOT NULL,
      item_signature TEXT NOT NULL,
      order_json TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE (client_id, request_id)
    );
    CREATE TABLE IF NOT EXISTS server_cart_items (
      client_id TEXT NOT NULL,
      item_id TEXT NOT NULL,
      quantity INTEGER NOT NULL CHECK (quantity BETWEEN 1 AND 20),
      PRIMARY KEY (client_id, item_id)
    );
  `);
  const audit=createAudit(db);
  const auth = authKey ? createAuth(db,authKey,adminEmail,adminPassword,emailDelivery,{securityEmail,securityPassword,audit}) : null;
  if (!auth && db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='users'").get()) { db.close(); throw Error('CUP_AUTH_KEY required for account database'); }
  const signer=auth?createReceiptSigner(db,authKey):null;
  const security=signer?createSecurity(db,signer,audit):null;
  const present=order=>signer?signer.inspect(order):order;
  // Customer responses keep verification results but omit technical signature metadata.
  const presentCustomer=order=>{const result=present(order);if(!result.payment)return result;const payment={...result.payment};delete payment.receipt;delete payment.refundReceipt;return {...result,payment};};
  const menu = JSON.parse(readFileSync(menuFile, 'utf8'));
  const menuById = new Map(menu.map(item => [item.id, item]));
  const selectCart = db.prepare('SELECT item_id AS itemId, quantity FROM server_cart_items WHERE client_id = ? ORDER BY item_id');
  const getCart = id => snapshot(selectCart.all(id), menuById);
  const next = {demo_placed:'preparing',preparing:'ready',ready:'completed'};
  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://localhost');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Demo-Client-Id, Authorization');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
    try {
      if(auth) { await auth.ready; res.setHeader('Cache-Control','no-store'); }
      if (url.pathname.startsWith('/auth/') || ['/admin/login','/admin/mfa','/admin/customers','/security/login','/security/mfa'].includes(url.pathname)) {
        if (!auth) throw new ApiError(503,'계정 인증이 설정되지 않았어요.');
        res.setHeader('Cache-Control','no-store');
        return send(res,200,await auth.handle(req,url.pathname,readBody));
      }
      if(url.pathname==='/auth-pqc/public-key'&&req.method==='GET'&&signer){auth.session(req,'security_admin');return send(res,200,{algorithm:'ML-DSA-65',keyId:signer.keyId,publicKey:signer.publicKey});}
      if(req.method==='GET'&&['/security','/security/app.js','/security/style.css'].includes(url.pathname)){
       const name=url.pathname==='/security'?'index.html':url.pathname.split('/').pop();
       res.setHeader('Content-Type',name.endsWith('.html')?'text/html; charset=utf-8':name.endsWith('.js')?'text/javascript; charset=utf-8':'text/css; charset=utf-8');
       res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'");res.setHeader('Cache-Control','no-store');return res.end(readFileSync(new URL('../security-web/'+name,import.meta.url)));
      }
      if(url.pathname.startsWith('/security/')){if(!security)throw new ApiError(503,'보안 기능이 설정되지 않았어요.');const user=auth.session(req,'security_admin');return send(res,200,await security(req,url.pathname,readBody,user));}
      if (url.pathname === '/health' && req.method === 'GET') {
        return send(res, 200, { status: 'ok', storage: 'sqlite' });
      }
      if (url.pathname === '/menu' && req.method === 'GET') {
        const delay = Math.max(0, Math.min(3000, Number(url.searchParams.get('delay') ?? 450) || 0));
        await new Promise(resolve => setTimeout(resolve, delay));
        if (url.searchParams.get('fail') === '1') throw new ApiError(503, 'Simulated failure');
        return send(res, 200, menu);
      }
      if (req.method === 'GET' && ['/admin','/admin/app.js','/admin/style.css'].includes(url.pathname)) {
        const name = url.pathname === '/admin' ? 'index.html' : url.pathname.split('/').pop();
        res.setHeader('Content-Type', name.endsWith('.html') ? 'text/html; charset=utf-8' : name.endsWith('.js') ? 'text/javascript; charset=utf-8' : 'text/css; charset=utf-8');
        res.setHeader('Content-Security-Policy', "default-src 'self'; frame-ancestors 'none'; base-uri 'none'");
        res.setHeader('Cache-Control','no-store');
        return res.end(readFileSync(new URL('../admin-web/'+name,import.meta.url)));
      }
      if (url.pathname.startsWith('/admin/orders')) {
        const a = Buffer.from(String(req.headers.authorization ?? '')), b = Buffer.from('Bearer '+adminToken);
        const admin=auth?auth.session(req,'admin'):null;
        if (auth) { /* authenticated above */ }
        else if (adminToken.length < 12 || a.length !== b.length || !timingSafeEqual(a,b)) throw new ApiError(401,'관리자 인증이 필요해요.');
        res.setHeader('Cache-Control','no-store');
        if (req.method === 'GET' && url.pathname === '/admin/orders') return send(res,200,db.prepare('SELECT order_json,client_id FROM orders ORDER BY created_at DESC').all().map(r=>({...presentCustomer(JSON.parse(r.order_json)),...(auth?{customerName:auth.customerName(r.client_id)}:{})})));
        const match = /^\/admin\/orders\/([a-zA-Z0-9-]+)$/.exec(url.pathname);
        if (!match || !['PATCH','DELETE'].includes(req.method)) throw new ApiError(405,'지원하지 않는 요청이에요.');
        const body = await readBody(req);
        const row = db.prepare('SELECT order_json FROM orders WHERE id = ?').get(match[1]);
        if (!row) throw new ApiError(404,'주문을 찾을 수 없어요.');
        const current = JSON.parse(row.order_json);
        const status = req.method === 'DELETE' ? 'cancelled' : body.status;
        if (current.status === 'cancelled' || (status !== 'cancelled' && (!next[current.status] || next[current.status] !== status))) throw new ApiError(409,'변경할 수 없는 주문 상태예요.');
        const reason = typeof body.reason === 'string' ? body.reason.trim() : '';
        if (status === 'cancelled' && (!reason || reason.length > 200)) throw new ApiError(400,'취소 사유를 1~200자로 입력해 주세요.');
        const at = new Date().toISOString();
        const order = {...current,status,updatedAt:at,history:[...(current.history ?? [{status:'demo_placed',at:current.createdAt}]),{status,at,...(status==='cancelled'?{reason}:{})}],...(status==='cancelled'?{cancelReason:reason,cancelledAt:at}:{})};
        if(status==='cancelled'&&current.payment?.status==='paid')order.payment={...current.payment,status:'refunded',refundId:randomUUID(),refundedAt:at,refundAmount:current.payment.amount};
        if(signer&&current.payment){const checked=signer.inspect(current).payment;if(checked.verification==='invalid'||checked.refundVerification==='invalid'){audit('signature.verify','invalid',admin?.id,admin?.role,current.id);throw new ApiError(409,'결제 영수증 서명 검증에 실패했어요.');}}
        if(signer&&order.payment?.status==='refunded')order.payment.refundReceipt=signer.issue(order,'refund');
        const result = db.prepare('UPDATE orders SET order_json = ? WHERE id = ? AND order_json = ?').run(JSON.stringify(order),current.id,row.order_json);
        if (result.changes !== 1) throw new ApiError(409,'주문이 변경됐어요. 다시 조회해 주세요.');
        audit(status==='cancelled'?'order.refund':'order.status','success',admin?.id,admin?.role,order.id);if(signer&&order.payment?.refundReceipt)audit('signature.refund','created',admin?.id,admin?.role,order.id);
        return send(res,200,presentCustomer(order));
      }
      if (!/^\/(cart|orders)(\/|$)/.test(url.pathname)) throw new ApiError(404, 'API 경로를 찾을 수 없어요.');
      const id = auth ? 'acct_'+auth.session(req,'customer').id : clientKey(req);
      if (!auth && id.startsWith('acct_')) throw new ApiError(403,'계정 주문은 인증이 필요해요.');
      if (url.searchParams.get('fail') === '1') throw new ApiError(503, 'Simulated failure');
      const itemPath = /^\/cart\/items\/([a-zA-Z0-9_-]+)$/.exec(url.pathname);

      if (req.method === 'GET' && url.pathname === '/orders') {
        const rows = db.prepare('SELECT order_json FROM orders WHERE client_id = ? ORDER BY created_at DESC').all(id);
        return send(res, 200, rows.map(row => presentCustomer(JSON.parse(row.order_json))));
      }
      const detail = /^\/orders\/([a-zA-Z0-9-]+)$/.exec(url.pathname);
      if (detail) {
        if (req.method !== 'GET') throw new ApiError(403,'주문 변경 및 취소는 매장에서만 가능해요.');
        const row = db.prepare('SELECT order_json FROM orders WHERE id = ? AND client_id = ?').get(detail[1],id);
        if (!row) throw new ApiError(404,'주문을 찾을 수 없어요.');
        return send(res,200,presentCustomer(JSON.parse(row.order_json)));
      }
      if (req.method === 'POST' && url.pathname === '/orders') {
        const body = await readBody(req);
        if (typeof body.requestId !== 'string' || !/^[a-zA-Z0-9_-]{8,100}$/.test(body.requestId)) {
          throw new ApiError(400, '유효한 주문 요청 ID가 필요해요.');
        }
        const items = validateItems(body.items, menuById);
        const signature = JSON.stringify([...items].sort((a, b) => a.itemId.localeCompare(b.itemId)));
        const existing = db.prepare('SELECT item_signature, order_json FROM orders WHERE client_id = ? AND request_id = ?')
          .get(id, body.requestId);
        if (existing) {
          if (existing.item_signature !== signature) throw new ApiError(409, '같은 요청 ID로 다른 주문을 등록할 수 없어요.');
          return send(res, 200, { order: presentCustomer(JSON.parse(existing.order_json)), alreadyCreated: true });
        }
        const current = snapshot(items, menuById);
        const paymentRequest=body.payment;
        if(auth||paymentRequest!==undefined){
          if(!paymentRequest||!PAYMENT_METHODS.has(paymentRequest.method)||!['success','failure'].includes(paymentRequest.scenario))throw new ApiError(422,'모의 결제 수단과 테스트 결과를 선택해 주세요.');
          if(paymentRequest.scenario==='failure'){audit('payment.declined','failure',auth?id.slice(5):null,auth?'customer':null);throw new ApiError(402,'모의 결제가 거절됐어요. 장바구니는 유지됩니다.');}
          if(paymentRequest.expectedAmount!==current.subtotal)throw new ApiError(409,'상품 금액이 변경됐어요. 메뉴를 확인해 주세요.');
        }
        const createdAt=new Date().toISOString();
        const order = { id: randomUUID(), ...current, createdAt, status: 'demo_placed', ...(paymentRequest?{payment:{id:randomUUID(),method:paymentRequest.method,status:'paid',amount:current.subtotal,currency:'KRW',paidAt:createdAt,mode:'simulation'}}:{}) };
        if(signer&&order.payment)order.payment.receipt=signer.issue(order,'payment');
        db.prepare('INSERT INTO orders (id, client_id, request_id, item_signature, order_json, created_at) VALUES (?, ?, ?, ?, ?, ?)')
          .run(order.id, id, body.requestId, signature, JSON.stringify(order), order.createdAt);
        if(order.payment){audit('payment.created','success',auth?id.slice(5):null,auth?'customer':null,order.id);if(signer)audit('signature.payment','created',id.slice(5),'customer',order.id);}
        return send(res, 201, { order:presentCustomer(order), alreadyCreated: false });
      }

      // Optional CRUD practice routes. The mobile cart is LOCAL SQLite and does not
      // depend on these routes. Kept to demonstrate REST behavior separately.
      if (req.method === 'GET' && url.pathname === '/cart') return send(res, 200, getCart(id));
      if (req.method === 'POST' && url.pathname === '/cart/items') {
        const body = await readBody(req);
        if (typeof body.itemId !== 'string' || !menuById.has(body.itemId)) throw new ApiError(404, '등록되지 않은 메뉴예요.');
        const quantity = validQty(body.quantity);
        db.prepare(`INSERT INTO server_cart_items (client_id, item_id, quantity) VALUES (?, ?, ?)
          ON CONFLICT(client_id, item_id) DO UPDATE SET quantity = MIN(20, server_cart_items.quantity + excluded.quantity)`)
          .run(id, body.itemId, quantity);
        return send(res, 201, getCart(id));
      }
      if (req.method === 'PATCH' && itemPath) {
        const body = await readBody(req);
        const quantity = validQty(body.quantity);
        const result = db.prepare('UPDATE server_cart_items SET quantity = ? WHERE client_id = ? AND item_id = ?')
          .run(quantity, id, itemPath[1]);
        if (result.changes === 0) throw new ApiError(404, '장바구니에 없는 메뉴예요.');
        return send(res, 200, getCart(id));
      }
      if (req.method === 'DELETE' && itemPath) {
        const result = db.prepare('DELETE FROM server_cart_items WHERE client_id = ? AND item_id = ?').run(id, itemPath[1]);
        if (result.changes === 0) throw new ApiError(404, '장바구니에 없는 메뉴예요.');
        return send(res, 200, getCart(id));
      }
      if (req.method === 'DELETE' && url.pathname === '/cart/items') {
        db.prepare('DELETE FROM server_cart_items WHERE client_id = ?').run(id);
        return send(res, 200, getCart(id));
      }
      throw new ApiError(405, '지원하지 않는 HTTP 메서드예요.');
    } catch (error) {
      const status = error instanceof ApiError || (Number.isInteger(error?.status) && error.status >= 400 && error.status <= 599) ? error.status : 500;
      if (status === 500) console.error('Cup & Go API error:', error);
      return send(res, status, { message: status !== 500 ? error.message : '서버 처리 중 문제가 발생했어요.' });
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] && new URL(`file://${process.argv[1]}`).href === import.meta.url) {
  const port = Number(process.env.PORT ?? 4000);
  createMockApiServer().listen(port, process.env.CUP_API_HOST || '127.0.0.1', () => {
    process.stdout.write(`Cup & Go SQLite API: http://localhost:${port}/menu + /orders\n`);
  });
}
