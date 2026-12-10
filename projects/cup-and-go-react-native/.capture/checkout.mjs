import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';
import { createMockApiServer } from '../scripts/mock-api.mjs';

const tmp = process.env.RUNNER_TEMP;
const out = join(tmp, 'cup-output');
const require = createRequire(join(tmp, 'cup-tools/package.json'));
const { chromium } = require('playwright-core');
const email = 'portfolio@example.test';
const password = randomBytes(20).toString('hex');
let signupCode;
const server = createMockApiServer({
  databaseFile: ':memory:', authKey: randomBytes(32).toString('hex'),
  emailDelivery: async ({code, email: to, purpose}) => {
    if (to === email && purpose === 'signup') signupCode = code;
  }
});
await new Promise(resolve => server.listen(4000,'127.0.0.1',resolve));
const browser = await chromium.launch({channel:'chrome'});
const viewport = { width: 390, height: 844 };
const context = await browser.newContext({
  viewport, locale:'ko-KR', timezoneId:'Asia/Seoul'
});
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
async function post(path, body) {
  const response = await fetch('http://127.0.0.1:4000' + path, {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)
  });
  assert.ok(response.ok, path + ' failed: ' + response.status);
  return response.json();
}
try {
  await post('/auth/email-code',{email,purpose:'signup'});
  const {proof} = await post('/auth/verify-email-code',{email,purpose:'signup',code:signupCode});
  await post('/auth/register',{email, name:'시연 고객',password,passwordConfirmation:password,code:proof});
  const page = await context.newPage();
  page.setDefaultTimeout(20000);
  page.on('pageerror',err => console.error(err.message));
  await page.goto('http://127.0.0.1:8081/');
  await page.getByLabel('이메일',{exact:true}).fill(email);
  await page.getByLabel('비밀번호',{exact:true}).fill(password);
  await page.getByRole('button',{name:'로그인',exact:true}).click();
  const latte = page.getByRole('button',{name:/바닐라 빈 라떼/}).first();
  await latte.waitFor();
  await page.evaluate(() => document.fonts.ready);
  await pause(700);
  const frameDir = join(tmp,'cup-frames');
  await mkdir(frameDir,{recursive:true});
  const session = await context.newCDPSession(page);
  const frames = [];
  const writes = [];
  session.on('Page.screencastFrame', ({data,sessionId}) => {
    const name = 'frame-' + frames.length + '.jpg';
    frames.push({name,at:performance.now()});
    writes.push(writeFile(join(frameDir,name),Buffer.from(data,'base64')));
    void session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{});
  });
  await session.send('Page.startScreencast',{format:'jpeg',quality:92,maxWidth:390,maxHeight:844});

  await page.screenshot({path:join(out,'menu.png')});
  await pause(2100);
  await latte.click();
  const add = page.getByRole('button',{name:/장바구니에 담기/});
  await add.waitFor();
  await pause(2300);
  await add.click();
  const pay = page.getByRole('button',{name:/모의 결제하기/});
  await pay.waitFor();
  await pause(1700);
  const method = page.getByRole('radio',{name:/카카오/});
  await method.click();
  await pause(1600);
  await pay.click();
  await page.getByText('결제가 완료되었어요!',{exact:true}).waitFor();
  await page.screenshot({path:join(out,'success.png')});
  await pause(3000);
  await page.getByRole('button',{name:/결제 내역 보러 가기/}).click();
  await page.getByText('주문 상세',{exact:true}).waitFor();
  const receipt = page.getByText('모의 결제 영수증',{exact:true});
  await receipt.scrollIntoViewIfNeeded();
  assert.ok(await page.getByText(/바닐라 빈 라떼 × 1/).count());
  await pause(500);
  await page.screenshot({path:join(out,'receipt.png')});
  await pause(3000);
  const end = performance.now();
  await session.send('Page.stopScreencast');
  await Promise.all(writes);
  assert.ok(frames.length > 3);
  const concat = frames.flatMap((f,i)=>[
    "file '" + f.name + "'",
    'duration ' + Math.max(0.01,((frames[i+1]?.at ?? end)-f.at)/1000).toFixed(3)
  ]);
  concat.push("file '" + frames.at(-1).name + "'");
  await writeFile(join(frameDir,'scenes.txt'), concat.join('\n')+'\n');
  console.log('Verified latte checkout, completion and receipt.');
} finally {
  await context.close();
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
