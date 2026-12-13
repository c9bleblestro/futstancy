import test from 'node:test';
import assert from 'node:assert/strict';
import {activityApi} from '../src/activity-api.ts';
import {activityPage} from '../src/activity-page.ts';
import type {Env} from '../src/types.ts';
test('Activity frontend uses same-origin proxy and SDK client',async()=>{
 const html=await activityPage().text();
 assert.match(html,/Gamestancy \| Servidor/);assert.doesNotMatch(html,/Gamestancy World/);
 assert.match(html,/\/\.proxy\/activity\/client\.js/);
});
test('Activity refuses unsigned state and action requests before accessing DB',async()=>{
 const env={DISCORD_APPLICATION_ID:'123456789012345678',ACTIVITY_CLIENT_SECRET:'test-secret'} as Env;
 for(const path of ['state','action','world','server']){
 const r=await activityApi(new Request('https://example.com/activity/'+path,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer forged'},body:'{"op":"mint","user_id":"123456789012345678"}'}),env);
 assert.equal(r.status,401);
 }
 const config=await activityApi(new Request('https://example.com/activity/config'),env);
 assert.deepEqual(await config.json(),{clientId:'123456789012345678'});
});

import {WorldLive} from '../src/world-live.ts';
test('World realtime refuses forged sessions and broadcasts only refresh signals',async()=>{
 const env={DISCORD_APPLICATION_ID:'123456789012345678',ACTIVITY_CLIENT_SECRET:'test-secret',WORLD_LIVE:{idFromName(){throw new Error('unauthorized socket reached binding')},get(){throw new Error('unauthorized socket reached binding')}}} as unknown as Env;
 const req=new Request('https://example.com/activity/live?room=notifications',{headers:{upgrade:'websocket','sec-websocket-protocol':'gw-v1, forged'}});
 assert.equal((await activityApi(req,env)).status,401);
 const messages:string[]=[];const ws={send:(x:string)=>messages.push(x),close:()=>{}} as unknown as WebSocket;
 const hub=new WorldLive({acceptWebSocket:()=>{},getWebSockets:()=>[ws]});
 assert.equal((await hub.fetch(new Request('https://world.internal/signal',{method:'POST'}))).status,204);
 assert.deepEqual(messages,['refresh']);
 hub.webSocketMessage(ws,'ping');assert.deepEqual(messages,['refresh','pong']);
});

import {createHmac} from 'node:crypto';
test('Server directory checks membership, returns real response fields and retires old modules',async()=>{
 const uid='123456789012345678',guild='223456789012345678',secret='test-secret';
 const env={DISCORD_APPLICATION_ID:uid,ACTIVITY_CLIENT_SECRET:secret,DISCORD_BOT_TOKEN:'fixture'} as Env;
 const signed=uid+'.'+(Date.now()+600000)+'.'+crypto.randomUUID();
 const token=signed+'.'+createHmac('sha256',secret).update('gamestancy-activity-v1:'+signed).digest('hex');
 const request=(path:string,body:unknown)=>activityApi(new Request('https://example.com/activity/'+path,{method:'POST',headers:{'content-type':'application/json',authorization:'Bearer '+token},body:JSON.stringify(body)}),env);
 const original=globalThis.fetch;let permitted=false,memberList=true;const calls:string[]=[];
 globalThis.fetch=async(input)=>{const url=String(input);calls.push(url);const path=new URL(url).pathname;
 if(path.endsWith('/members/'+uid))return new Response('{}',{status:permitted?200:404});
 if(path.endsWith('/members')||path.endsWith('/members/search'))return new Response(memberList?JSON.stringify([{user:{id:uid,username:'alice',avatar:null,bot:false},nick:'Alice',joined_at:'2026-01-01T00:00:00Z'}]):'{}',{status:memberList?200:403});
 if(path.endsWith('/guilds/'+guild))return Response.json({name:'Test Server',approximate_member_count:123,approximate_presence_count:45,premium_subscription_count:2,premium_tier:1,roles:[{},{}]});
 throw Error('Unexpected request '+url)};
 try{
 assert.equal((await request('server',{guildId:guild})).status,403);assert.equal(calls.length,1);
 permitted=true;
 const result=await request('server',{guildId:guild});assert.equal(result.status,200);
 const data=await result.json();assert.equal(data.server.members,123);assert.equal(data.server.online,45);assert.equal(data.server.roles,1);assert.equal(data.members[0].name,'Alice');
 assert.equal((await request('server',{guildId:'bad'})).status,400);
 await request('server',{guildId:guild,query:'A B'});assert.ok(calls.some(x=>x.includes('members/search?limit=100&query=A%20B')));
 memberList=false;const limited=await (await request('server',{guildId:guild})).json();assert.equal(limited.server.members,123);assert.match(limited.memberListError,/Server Members Intent/);
 for(const path of ['state','action','world'])assert.equal((await request(path,{})).status,410);
 }finally{globalThis.fetch=original}
});
