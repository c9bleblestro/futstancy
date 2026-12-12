import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import type {Database,Statement} from '../src/types.ts';
import {start,account} from '../src/storage.ts';
import {mint,figures,listFigure,buyFigure,stock,figure,setTheme,getTheme} from '../src/os-store.ts';
import {phoneSvg,figureSvg} from '../src/os-art.ts';
import {handleInteraction} from '../src/handler.ts';
class DB implements Database{
 c=new DatabaseSync(':memory:');
 constructor(){this.c.exec(readFileSync(new URL('../migrations/0001_init.sql',import.meta.url),'utf8'));this.c.exec(readFileSync(new URL('../migrations/0002_card_editions.sql',import.meta.url),'utf8'));}
 prepare(sql:string):Statement{
  let args:(string|number|null)[]=[];const db=this.c;
  return {bind(...x){args=x;return this;},async first<T>(){return (db.prepare(sql).get(...args)??null) as T|null;},async all<T>(){return {results:db.prepare(sql).all(...args) as T[]};},async run(){return {meta:{changes:Number(db.prepare(sql).run(...args).changes)}};}};
 }
 async batch(s:Statement[]){this.c.exec('BEGIN');try{const r=[];for(const x of s)r.push(await x.run());this.c.exec('COMMIT');return r;}catch(e){this.c.exec('ROLLBACK');throw e;}}
}
test('limited figures use real coins, unique serials and atomic resale',async()=>{
 const db=new DB();await start(db,'a');await start(db,'b');
 assert.equal(await mint(db,'a','orbit','r1'),true);
 assert.equal(await mint(db,'a','orbit','r2'),false);
 assert.equal(await mint(db,'b','miso','r1'),false);
 assert.equal((await account(db,'a'))?.coins,1050);
 const r=(await figures(db,'a'))[0];assert.equal(r.serial,1);
 assert.equal(await listFigure(db,'b',r.id,400),false);
 assert.equal(await listFigure(db,'a',r.id,400),true);
 const listing=(await figure(db,r.id))!.listing_id!;
 assert.equal(await buyFigure(db,'a',r.id,listing),false);
 assert.equal(await buyFigure(db,'b',r.id,listing),true);
 assert.equal(await buyFigure(db,'b',r.id,listing),false);
 assert.equal((await account(db,'a'))?.coins,1430);
 assert.equal((await account(db,'b'))?.coins,1100);
 assert.equal((await figures(db,'b'))[0].serial,1);
 assert.equal((await stock(db))[0].sold,1);
 for(let i=0;i<6;i++){await start(db,'n'+i);assert.equal(await mint(db,'n'+i,'noir','noir'+i),i<5);}
 assert.equal((await stock(db)).find(x=>x.key==='noir')?.sold,5);
 db.c.close();
});
test('OS theme, ownership and art',async()=>{
 const db=new DB();const uid='123456789012345678';await start(db,uid);
 assert.equal(await setTheme(db,uid,'mint'),true);
 assert.equal(await getTheme(db,uid),'mint');
 assert.equal(await setTheme(db,uid,'unknown'),false);
 const env={DB:db,DISCORD_PUBLIC_KEY:''};
 const home=await handleInteraction({type:2,id:'1',guild_id:'1',member:{user:{id:uid,username:'test'}},data:{name:'os'}},env);
 assert.match(JSON.stringify(home),/Sua tela inicial/);
 const denied=await handleInteraction({type:3,id:'2',guild_id:'1',member:{user:{id:'other',username:'test'}},data:{custom_id:'os:'+uid+':daily'}},env);
 assert.match(JSON.stringify(denied),/outro membro/);
 assert.match(phoneSvg('mint'),/GAMESTANCY/);
 assert.match(figureSvg('noir',3)??'',/#003/);
 db.c.close();
});
