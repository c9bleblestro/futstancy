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
 const request=async(uid:string,op:string,body:Record<string,unknown>={})=>{const r=await worldApi(db,uid,{op,...body});return {status:r.status,data:await r.json() as any};};
 return {a,b,request,sqlite};
}
test('World persists social interactions, real room presence, ownership and privacy',async()=>{
 const {a,b,request:q,sqlite}=fixture();
 try{
 assert.equal((await q(a,'init',{name:'A'})).status,200);
 assert.equal((await q(b,'init',{name:'B'})).status,200);
 await q(a,'join',{room:'plaza'});const room=await q(b,'join',{room:'plaza'});
 assert.equal(room.data.players.length,2);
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
