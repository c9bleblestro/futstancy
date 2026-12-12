import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {worldApi} from '../src/world-api.ts';
import type {Database,Statement} from '../src/types.ts';
function fixture(){
 const sqlite=new DatabaseSync(':memory:');
 sqlite.exec('CREATE TABLE users(user_id TEXT PRIMARY KEY,coins INTEGER NOT NULL,purchase_nonce TEXT,last_daily_ms INTEGER)');
 const a='123456789012345678',b='223456789012345678';
 sqlite.prepare('INSERT INTO users VALUES(?,?,NULL,NULL)').run(a,1500);
 sqlite.prepare('INSERT INTO users VALUES(?,?,NULL,NULL)').run(b,1500);
 const db:Database={
  prepare(sql){let args:(string|number|null)[]=[];const s:Statement={bind(...v){args=v;return s;},async first<T>(){return (sqlite.prepare(sql).get(...args)??null) as T|null;},async all<T>(){return {results:sqlite.prepare(sql).all(...args) as T[]};},async run(){return {meta:{changes:Number(sqlite.prepare(sql).run(...args).changes)}};}};return s;},
  async batch(stmts){sqlite.exec('BEGIN');try{const result=[];for(const s of stmts)result.push(await s.run());sqlite.exec('COMMIT');return result;}catch(e){sqlite.exec('ROLLBACK');throw e;}}
 };
 const request=async(uid:string,op:string,body:Record<string,unknown>={},staffIds?:string)=>{const r=await worldApi(db,uid,{op,...body},staffIds);return {status:r.status,data:await r.json() as any};};
 return {a,b,request,sqlite};
}
test('World persists social interactions, real room presence, ownership and privacy',async()=>{
 const {a,b,request:q,sqlite}=fixture();
 try{
 assert.equal((await q(a,'init',{name:'A'})).status,200);
 assert.equal((await q(b,'init',{name:'B'})).status,200);
 await q(a,'join',{room:'plaza'});const room=await q(b,'join',{room:'plaza'});
 assert.equal(room.data.players.length,2);
 assert.notDeepEqual(room.data.players.map((p:any)=>[p.x,p.y])[0],room.data.players.map((p:any)=>[p.x,p.y])[1]);
 assert.equal((await q(a,'move',{room:'plaza',x:4,y:4})).status,409);
 const move=await q(a,'move',{room:'plaza',x:2,y:3});assert.equal(move.data.players.find((p:any)=>p.uid===a).x,2);
 assert.equal((await q(a,'move',{room:'cafe',x:1,y:1})).status,409);
 assert.equal((await q(a,'chat',{room:'plaza',text:'Olá'})).status,200);
 assert.equal((await q(b,'sync',{room:'plaza'})).data.chat[0].body,'Olá');
 await q(a,'post',{text:'Meu quarto',room:'home:'+a});
 const feed=await q(b,'feed');const id=feed.data.posts[0].id;
 assert.equal((await q(b,'like',{post:id,on:true})).status,200);
 assert.equal((await q(b,'comment',{post:id,text:'Legal!'})).data.comments.length,1);
 await q(b,'follow',{target:a,on:true});
 assert.equal((await q(b,'feed',{following:true})).data.posts[0].likes,1);
 assert.equal((await q(b,'profile',{target:a})).data.profile.followers,1);
 assert.equal((await q(a,'purchase',{item:'sofa'})).status,200);
 assert.equal((await q(a,'purchase',{item:'sofa'})).status,409);
 assert.equal((await q(a,'me')).data.coins,1200);
 assert.equal((await q(a,'room-save',{title:'Meu loft',public:false,decor:[{item:'sofa',x:4,y:4}]})).status,200);
 assert.equal((await q(b,'join',{room:'home:'+a})).status,403);
 assert.equal((await q(a,'join',{room:'home:'+a})).data.room.decor[0].item,'sofa');
 assert.equal((await q(a,'room-save',{title:'Meu loft',public:true,decor:[{item:'lamp',x:4,y:4}]})).status,400);
 await q(b,'block',{target:a});
 assert.equal((await q(b,'feed')).data.posts.length,0);
 assert.equal((await q(b,'profile',{target:a})).status,404);
 assert.equal((await q(b,'report',{target:a,reason:'Teste de denúncia'})).status,200);
 }finally{sqlite.close();}
});

test('World release: stories expire, invalid photos fail and furniture transfers atomically',async()=>{
 const {a,b,request:q,sqlite}=fixture();
 try{
 await q(a,'init',{name:'A'});await q(b,'init',{name:'B'});
 assert.equal((await q(a,'story-add',{text:'Meu momento'})).status,200);
 const story=(await q(b,'stories')).data.stories[0];assert.equal(story.body,'Meu momento');
 assert.equal((await q(b,'story-delete',{id:story.id})).status,200);
 assert.equal((await q(b,'stories')).data.stories.length,1);
 sqlite.exec('UPDATE world_stories SET created=0');
 assert.equal((await q(b,'stories')).data.stories.length,0);
 assert.equal((await q(a,'post',{photo:'data:image/svg+xml;base64,PHN2Zz4='})).status,400);
 assert.equal((await q(a,'purchase',{item:'sofa'})).status,200);
 assert.equal((await q(a,'room-save',{title:'Meu loft',public:true,decor:[{item:'sofa',x:4,y:4}]})).status,200);
 assert.equal((await q(a,'market-list',{item:'sofa',price:400})).status,409);
 assert.equal((await q(a,'room-save',{title:'Meu loft',public:true,decor:[]})).status,200);
 assert.equal((await q(a,'market-list',{item:'sofa',price:400})).status,200);
 assert.equal((await q(a,'room-save',{title:'Meu loft',public:true,decor:[{item:'sofa',x:4,y:4}]})).status,400);
 const listing=(await q(b,'market')).data.listings[0];
 assert.equal((await q(a,'market-buy',{id:listing.id})).status,409);
 assert.equal((await q(b,'market-buy',{id:listing.id})).status,200);
 assert.equal((await q(b,'market-buy',{id:listing.id})).status,409);
 assert.deepEqual((await q(a,'me')).data.owned,[]);
 assert.deepEqual((await q(b,'me')).data.owned,['sofa']);
 assert.equal((await q(a,'me')).data.coins,1580);
 assert.equal((await q(b,'me')).data.coins,1100);
 }finally{sqlite.close();}
});

test('World Game Center: only participants can move, turns are enforced, win is persisted',async()=>{
 const {a,b,request:q,sqlite}=fixture();
 try{await q(a,'init',{name:'A'});await q(b,'init',{name:'B'});
 const id=(await q(a,'game-create')).data.id;assert.ok(id);
 assert.equal((await q(a,'game-join',{id})).status,409);
 assert.equal((await q(b,'game-join',{id})).status,200);
 assert.equal((await q(b,'game-move',{id,cell:0})).status,409);
 for(const [uid,cell] of [[a,0],[b,3],[a,1],[b,4],[a,2]] as const)assert.equal((await q(uid,'game-move',{id,cell})).status,200);
 const g=(await q(b,'games')).data.games.find((g:any)=>g.id===id);
 assert.equal(g.status,'finished');assert.equal(g.winner,a);
 assert.equal((await q(b,'game-move',{id,cell:5})).status,409);
 }finally{sqlite.close();}
});

test('World community: pets, approved creator sales, events and moderator permissions',async()=>{
 const {a,b,request:q,sqlite}=fixture();
 try{
 await q(a,'init',{name:'A'});await q(b,'init',{name:'B'});
 assert.equal((await q(a,'pet-adopt',{kind:'cat',name:'Mochi'})).status,200);
 assert.equal((await q(a,'pet-adopt',{kind:'dog',name:'Puff'})).status,409);
 assert.equal((await q(a,'pet-care')).status,200);
 assert.equal((await q(a,'pet-care')).status,409);
 assert.equal((await q(a,'join',{room:'plaza'})).data.players[0].pet,'cat');
 assert.equal((await q(a,'me')).data.coins,1250);
 assert.equal((await q(a,'brand-save',{name:'Mochi Studio'})).status,200);
 assert.equal((await q(a,'design-submit',{name:'Hoodie',base:'hoodie',color:2,pattern:1,price:200})).status,200);
 const d=(await q(a,'community')).data.designs[0];
 assert.equal((await q(b,'design-catalog')).data.designs.length,0);
 assert.equal((await q(a,'staff-design',{id:d.id,on:true})).status,403);
 assert.equal((await q(a,'staff-design',{id:d.id,on:true},b)).status,403);
 assert.equal((await q(b,'staff-design',{id:d.id,on:true},b)).status,200);
 assert.equal((await q(b,'design-catalog')).data.designs.length,1);
 assert.equal((await q(b,'design-buy',{id:d.id})).status,200);
 assert.equal((await q(b,'design-buy',{id:d.id})).status,409);
 assert.equal((await q(a,'me')).data.coins,1430);
 assert.equal((await q(b,'me')).data.coins,1300);
 assert.equal((await q(b,'community')).data.owned.length,1);
 assert.equal((await q(b,'design-equip',{id:d.id})).status,200);
 assert.equal(JSON.parse((await q(b,'me')).data.me.design).id,d.id);
 assert.equal((await q(b,'design-equip',{id:''})).status,200);
 assert.equal((await q(b,'me')).data.me.design,null);
 const event={title:'Festival',description:'Evento social',room:'plaza',starts:Date.now()+86400000};
 assert.equal((await q(a,'staff-event',event)).status,403);
 assert.equal((await q(b,'staff-event',event,b)).status,200);
 const e=(await q(a,'events')).data.events[0];
 assert.equal((await q(a,'event-rsvp',{id:e.id,on:true})).status,200);
 assert.equal((await q(b,'events')).data.events[0].attendees,1);
 assert.equal((await q(b,'report',{target:a,reason:'Teste'})).status,200);
 assert.equal((await q(a,'staff-queue')).status,403);
 const r=(await q(b,'staff-queue',{},b)).data.reports[0];
 assert.equal((await q(b,'staff-review',{id:r.id,decision:'suspend'},b)).status,200);
 assert.equal((await q(a,'me')).status,403);
 assert.equal((await q(b,'staff-unsuspend',{target:a},b)).status,200);
 assert.equal((await q(a,'me')).status,200);
 }finally{sqlite.close()}
});

test('World social: mutual-follow messages, privacy, search and notifications',async()=>{
 const {a,b,request:q,sqlite}=fixture();
 try{
 await q(a,'init',{name:'Alice'});await q(b,'init',{name:'Bruno'});
 assert.equal((await q(a,'dm-send',{target:b,text:'Oi'})).status,403);
 await q(a,'follow',{target:b,on:true});await q(b,'follow',{target:a,on:true});
 assert.equal((await q(a,'dm-send',{target:b,text:'Olá Bruno'})).status,200);
 assert.equal((await q(b,'dm-inbox')).data.people[0].unread,1);
 assert.equal((await q(b,'dm-thread',{target:a})).data.messages[0].body,'Olá Bruno');
 assert.equal((await q(b,'dm-inbox')).data.people[0].unread,0);
 assert.equal((await q(b,'notifications')).data.notifications[0].kind,'message');
 assert.equal((await q(a,'search-people',{query:'bru'})).data.people[0].uid,b);
 await q(b,'preferences-save',{dm:false,notifications:false});
 assert.equal((await q(a,'dm-send',{target:b,text:'Oi novamente'})).status,403);
 await q(b,'block',{target:a,on:true});
 assert.equal((await q(a,'search-people',{query:'bru'})).data.people.length,0);
 }finally{sqlite.close()}
});
test('World editor and paid jobs: persistent finishes, bounded token and one payout',async()=>{
 const {a,request:q,sqlite}=fixture();
 try{
 await q(a,'init',{name:'Alice'});
 assert.equal((await q(a,'room-save',{title:'Loft',public:true,floor:4,wall:3,decor:[{item:'bed',x:1,y:1,rotation:1}]})).status,200);
 const home=(await q(a,'join',{room:'home:'+a})).data.room;
 assert.equal(home.floor,4);assert.equal(home.wall,3);assert.equal(home.decor[0].rotation,1);
 assert.equal((await q(a,'room-save',{title:'Loft',public:true,floor:99,decor:[]})).status,400);
 const run=(await q(a,'work-start',{kind:'cafe'})).data;
 assert.equal((await q(a,'work-finish',{token:run.token,sequence:run.sequence})).status,409);
 sqlite.prepare('UPDATE world_work SET started=? WHERE uid=?').run(Date.now()-5000,a);
 assert.equal((await q(a,'work-finish',{token:run.token,sequence:[]})).status,409);
 assert.equal((await q(a,'work-finish',{token:run.token,sequence:run.sequence})).status,200);
 assert.equal((await q(a,'work-finish',{token:run.token,sequence:run.sequence})).status,409);
 assert.equal((await q(a,'me')).data.coins,1530);
 }finally{sqlite.close()}
});

test('World Arcade: server scores timing, grants once, upgrades business and caps rewards',async()=>{
 const {a,request:q,sqlite}=fixture();
 try{
 await q(a,'init',{name:'Alice'});
 assert.equal((await q(a,'business-create',{name:'Aurora Kart',kind:'race'})).status,200);
 assert.equal((await q(a,'business-create',{name:'Duplicate',kind:'race'})).status,409);
 assert.equal((await q(a,'business-upgrade')).status,200);
 assert.equal((await q(a,'business-state')).data.own.level,2);
 const r=await q(a,'arcade-start',{kind:'race'});assert.equal(r.status,200);
 assert.equal((await q(a,'arcade-start',{kind:'dance'})).status,429);
 const run=r.data;
 assert.equal((await q(a,'arcade-finish',{token:run.token,hits:run.plan})).status,409);
 sqlite.prepare('UPDATE world_arcade SET started=? WHERE uid=?').run(Date.now()-run.duration,a);
 const finish=await q(a,'arcade-finish',{token:run.token,hits:run.plan});
 assert.equal(finish.status,200);assert.equal(finish.data.score,7);assert.equal(finish.data.reward,40);assert.equal(finish.data.bonus,4);
 assert.equal((await q(a,'arcade-finish',{token:run.token,hits:run.plan})).status,409);
 assert.equal((await q(a,'me')).data.coins,644);
 assert.equal((await q(a,'arcade-rank',{kind:'race'})).data.ranking[0].score,7);
 assert.equal((await q(a,'business-state')).data.own.earnings,4);
 }finally{sqlite.close()}
});

test('World live rooms: 40-player population and seating interactions',async()=>{
 const {a,b,request:q,sqlite}=fixture();
 try{
 await q(a,'init',{name:'Alice'});await q(b,'init',{name:'Bruno'});
 for(let i=0;i<38;i++){const uid=String(300000000000000000n+BigInt(i));sqlite.prepare('INSERT INTO users VALUES(?,?,NULL,NULL)').run(uid,1500);await q(uid,'init',{name:'Player '+i});assert.equal((await q(uid,'join',{room:'plaza'})).status,200)}
 await q(a,'join',{room:'plaza'});const room=await q(b,'join',{room:'plaza'});
 assert.equal(room.data.players.length,40);
 assert.equal((await q(a,'interact',{room:'plaza',x:4,y:4})).status,409);
 const sit=await q(a,'interact',{room:'plaza',x:2,y:4});
 assert.equal(sit.status,200);assert.equal(sit.data.players.find((p:any)=>p.uid===a).emote,'sit');
 const left=await q(a,'move',{room:'plaza',x:3,y:4,emote:'idle'});assert.equal(left.status,200);
 assert.equal(left.data.players.find((p:any)=>p.uid===a).emote,'idle');
 const event={title:'Festival',description:'Teste coletivo',room:'plaza',starts:Date.now()-5000};
 assert.equal((await q(b,'staff-event',event,b)).status,200);
 const e=(await q(a,'events')).data.events[0];
 assert.equal((await q(a,'event-checkin',{id:e.id})).status,409);
 await q(a,'event-rsvp',{id:e.id,on:true});
 assert.equal((await q(a,'event-checkin',{id:e.id})).status,200);
 assert.equal((await q(a,'event-checkin',{id:e.id})).status,409);
 assert.equal((await q(b,'events')).data.events[0].checked_in,1);
 }finally{sqlite.close()}
});
