import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.ts';
import {COMMANDS, COMMAND_VERSION} from '../src/commands.ts';

const hex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(n => n.toString(16).padStart(2, '0')).join('');

test('worker responde ao status público sem credenciais', async () => {
  const response = await worker.fetch(new Request('https://futstancy.example/health'), {} as never, { waitUntil() {} });
  assert.equal(response.status, 200);
  assert.equal((await response.json() as { worker: string }).worker, 'online');
  const landing = await worker.fetch(new Request('https://futstancy.example/'), {} as never, { waitUntil() {} });
  assert.equal(landing.status, 200);
  assert.match(await landing.text(), /FUTSTANCY/);
});

test('rejeita requisição não autenticada e responde PING assinado', async () => {
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']);
  const key = hex(await crypto.subtle.exportKey('raw', pair.publicKey));
  const raw = JSON.stringify({ type: 1, id: 'fake-ping', application_id: '0' });
  const time = String(Math.floor(Date.now() / 1000));
  const sig = hex(await crypto.subtle.sign('Ed25519', pair.privateKey, new TextEncoder().encode(time + raw)));
  const env = { DISCORD_PUBLIC_KEY: key } as never;
  const ctx = { waitUntil(p: Promise<unknown>) { void p.catch(() => {}); } };
  const invalid = await worker.fetch(new Request('https://example.com/interactions', { method: 'POST', body: raw }), env, ctx);
  assert.equal(invalid.status, 401);
  const good = await worker.fetch(new Request('https://example.com/interactions', { method: 'POST', body: raw, headers: {
    'x-signature-ed25519': sig,
    'x-signature-timestamp': time,
  } }), env, ctx);
  assert.equal(good.status, 200);
  assert.deepEqual(await good.json(), { type: 1 });
});


test('PING atualiza o registro global antigo sem manter comandos obsoletos', async (t) => {
  let version = 'v6.0.0-gamestancy-os';
  let registered = ['fut','sound','fm','wk'];
  const DB = {prepare(sql:string){
    if(sql.startsWith('SELECT')) return {async first(){return {value:version};}};
    return {bind(value:string){return {async run(){version=value;}};}};
  }};
  const called=t.mock.method(globalThis,'fetch',async (url:string,init:RequestInit)=>{
    assert.match(url,/\/applications\/123456789012345678\/commands$/);
    assert.equal(init.method,'PUT');
    const body=JSON.parse(String(init.body));
    assert.deepEqual(body,COMMANDS);
    registered=body.map((command:{name:string})=>command.name);
    return new Response('[]',{status:200});
  });
  const pair=await crypto.subtle.generateKey({name:'Ed25519'},true,['sign','verify']);
  const key=hex(await crypto.subtle.exportKey('raw',pair.publicKey));
  const raw=JSON.stringify({type:1,id:'cleanup-ping'});
  const time=String(Math.floor(Date.now()/1000));
  const sig=hex(await crypto.subtle.sign('Ed25519',pair.privateKey,new TextEncoder().encode(time+raw)));
  const env={DB,DISCORD_PUBLIC_KEY:key,DISCORD_APPLICATION_ID:'123456789012345678',DISCORD_BOT_TOKEN:'test-token'} as never;
  const tasks:Promise<unknown>[]=[];
  const ping=()=>worker.fetch(new Request('https://example.com/interactions',{method:'POST',body:raw,headers:{
    'x-signature-ed25519':sig,'x-signature-timestamp':time,
  }}),env,{waitUntil(task){tasks.push(task);}});
  assert.equal((await ping()).status,200);
  await Promise.all(tasks);
  assert.equal(version,COMMAND_VERSION);
  assert.deepEqual(registered,['fut','sincronizar','parar_sincronizacao','os','rpc']);
  assert.equal((await ping()).status,200);
  await Promise.all(tasks);
  assert.equal(called.mock.callCount(),1);
});
