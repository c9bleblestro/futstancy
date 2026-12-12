// Run against a local Cloudflare Worker with real D1 and Durable Objects.
// All identities and HMAC keys below are disposable, local-only test fixtures.
import {createHmac,randomUUID} from 'node:crypto';
import {spawn,execFileSync} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const dir=await mkdtemp(join(tmpdir(),'world-live-'));
const secret='local-world-test-key-not-for-production';
const port=8789,base='http://127.0.0.1:'+port;
const a='123456789012345678',b='223456789012345678';
const tokens=new Map();
for(const uid of [a,b]){const body=uid+'.'+(Date.now()+1800000)+'.'+randomUUID();tokens.set(uid,body+'.'+createHmac('sha256',secret).update('gamestancy-activity-v1:'+body).digest('hex'))}
let worker,logs='';const sockets=[];
const pause=ms=>new Promise(r=>setTimeout(r,ms));
async function call(uid,op,body={}){const r=await fetch(base+'/activity/world',{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+tokens.get(uid)},body:JSON.stringify({op,...body})});const data=await r.json();return {status:r.status,data}}
function socket(uid,room){return new Promise((resolve,reject)=>{const ws=new WebSocket(base.replace('http:','ws:')+'/.proxy/activity/live?room='+encodeURIComponent(room),['gw-v1',tokens.get(uid)]);sockets.push(ws);const t=setTimeout(()=>reject(Error('WebSocket upgrade timed out')),10000);ws.addEventListener('open',()=>{clearTimeout(t);resolve(ws)},{once:true});ws.addEventListener('error',()=>{clearTimeout(t);reject(Error('WebSocket handshake failed for '+room))},{once:true})})}
function message(ws,expected){return new Promise((resolve,reject)=>{const t=setTimeout(()=>{ws.removeEventListener('message',on);reject(Error('Missing WebSocket signal: '+expected))},10000);function on(e){if(e.data===expected){clearTimeout(t);ws.removeEventListener('message',on);resolve()}}ws.addEventListener('message',on)})}
try{
 execFileSync('npx',['wrangler','d1','migrations','apply','DB','--local','--persist-to',dir],{stdio:'inherit',env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false'}});
 worker=spawn('npx',['wrangler','dev','--local','--port',String(port),'--persist-to',dir,'--var','ACTIVITY_CLIENT_SECRET:'+secret],{env:{...process.env,CI:'true',WRANGLER_SEND_METRICS:'false'},stdio:['ignore','pipe','pipe'],detached:true});
 for(const s of [worker.stdout,worker.stderr])s.on('data',d=>{logs=(logs+d.toString()).slice(-30000)});
 let ready=false;for(let i=0;i<120;i++){try{const r=await fetch(base+'/activity/config');if(r.ok){ready=true;break}}catch{}await pause(500)}assert.ok(ready,'Worker did not start');
 for(const uid of [a,b]){assert.equal((await call(uid,'init',{name:uid===a?'Alice':'Bruno'})).status,200);assert.equal((await call(uid,'join',{room:'plaza'})).status,200)}
 const ws=await socket(b,'plaza');assert.equal(ws.protocol,'gw-v1');
 const pong=message(ws,'pong');ws.send('ping');await pong;
 const refreshed=message(ws,'refresh');assert.equal((await call(a,'move',{room:'plaza',x:5,y:6,emote:'idle'})).status,200);await refreshed;
 const snapshot=await call(b,'sync',{room:'plaza'});assert.equal(snapshot.data.players.find(p=>p.uid===a).x,5);
 await call(a,'follow',{target:b,on:true});await call(b,'follow',{target:a,on:true});
 const notify=await socket(b,'notifications'),notified=message(notify,'refresh');
 assert.equal((await call(a,'dm-send',{target:b,text:'Teste local'})).status,200);await notified;
 const inbox=await call(b,'notifications');assert.ok(inbox.data.notifications.some(n=>n.kind==='message'));
 const forged=await fetch(base+'/activity/live?room=plaza',{headers:{'sec-websocket-protocol':'gw-v1, forged'}});assert.equal(forged.status,401);
 console.log('Local Cloudflare D1 + Durable Object WebSocket: authenticated upgrade, ping, movement, private notification and forged token rejection passed.');
}catch(e){console.error(logs);throw e}finally{for(const ws of sockets)ws.close();if(worker?.pid){try{process.kill(-worker.pid,'SIGTERM')}catch{}}await pause(500);await rm(dir,{recursive:true,force:true})}
