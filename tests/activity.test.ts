import test from 'node:test';
import assert from 'node:assert/strict';
import {activityApi} from '../src/activity-api.ts';
import {activityPage} from '../src/activity-page.ts';
import type {Env} from '../src/types.ts';
test('Activity frontend uses same-origin proxy and SDK client',async()=>{
 const html=await activityPage().text();
 assert.match(html,/Gamestancy World/);
 assert.match(html,/\/\.proxy\/activity\/client\.js/);
});
test('Activity refuses unsigned state and action requests before accessing DB',async()=>{
 const env={DISCORD_APPLICATION_ID:'123456789012345678',ACTIVITY_CLIENT_SECRET:'test-secret'} as Env;
 for(const path of ['state','action','world']){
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
