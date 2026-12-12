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
