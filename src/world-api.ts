import type {Database} from './types.ts';
import {account,start,daily} from './storage.ts';

const schema=[
 'CREATE TABLE IF NOT EXISTS world_profiles (uid TEXT PRIMARY KEY,name TEXT NOT NULL,bio TEXT NOT NULL DEFAULT \'\',skin INTEGER NOT NULL DEFAULT 1,hair INTEGER NOT NULL DEFAULT 0,shirt INTEGER NOT NULL DEFAULT 0,pants INTEGER NOT NULL DEFAULT 0,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS world_rooms (owner TEXT PRIMARY KEY,title TEXT NOT NULL,public INTEGER NOT NULL DEFAULT 1,decor TEXT NOT NULL DEFAULT \'[]\')',
 'CREATE TABLE IF NOT EXISTS world_presence (uid TEXT PRIMARY KEY,room TEXT NOT NULL,x REAL NOT NULL,y REAL NOT NULL,emote TEXT NOT NULL DEFAULT \'idle\',seen INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS world_presence_room ON world_presence(room,seen)',
 'CREATE TABLE IF NOT EXISTS world_chat (id INTEGER PRIMARY KEY AUTOINCREMENT,room TEXT NOT NULL,uid TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS world_chat_room ON world_chat(room,id DESC)',
 'CREATE TABLE IF NOT EXISTS world_posts (id INTEGER PRIMARY KEY AUTOINCREMENT,uid TEXT NOT NULL,body TEXT NOT NULL,room TEXT,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS world_comments (id INTEGER PRIMARY KEY AUTOINCREMENT,post INTEGER NOT NULL,uid TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS world_likes (post INTEGER NOT NULL,uid TEXT NOT NULL,PRIMARY KEY(post,uid))',
 'CREATE TABLE IF NOT EXISTS world_follows (uid TEXT NOT NULL,target TEXT NOT NULL,PRIMARY KEY(uid,target))',
 'CREATE TABLE IF NOT EXISTS world_blocks (uid TEXT NOT NULL,target TEXT NOT NULL,PRIMARY KEY(uid,target))',
 'CREATE TABLE IF NOT EXISTS world_reports (id INTEGER PRIMARY KEY AUTOINCREMENT,uid TEXT NOT NULL,target TEXT NOT NULL,reason TEXT NOT NULL,created INTEGER NOT NULL)',
 'CREATE TABLE IF NOT EXISTS world_owned (uid TEXT NOT NULL,item TEXT NOT NULL,PRIMARY KEY(uid,item))',
 'CREATE TABLE IF NOT EXISTS world_visits (owner TEXT NOT NULL,visitor TEXT NOT NULL,seen INTEGER NOT NULL,PRIMARY KEY(owner,visitor))'
];
const initialized=new WeakMap<Database,Promise<unknown>>();
async function init(db:Database){let p=initialized.get(db);if(!p){p=db.batch(schema.map(s=>db.prepare(s))).catch(e=>{initialized.delete(db);throw e;});initialized.set(db,p);}await p;}
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const err=(s:string,status=400)=>json({error:s},status);
const str=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
const userId=(v:unknown)=>typeof v==='string'&&/^\d{15,22}$/.test(v)?v:'';
const int=(v:unknown,min:number,max:number)=>typeof v==='number'&&Number.isInteger(v)&&v>=min&&v<=max?v:null;
const publicRooms=[{id:'plaza',name:'Central Plaza',description:'Praça e jardim',kind:'plaza'},{id:'cafe',name:'Café Aurora',description:'Café e lounge',kind:'cafe'},{id:'club',name:'Studio Night',description:'Música e dança',kind:'club'}];
const catalog=[{id:'shirt-3',name:'Lavender Club',type:'shirt',value:3,price:180},{id:'shirt-4',name:'Mint Society',type:'shirt',value:4,price:180},{id:'shirt-5',name:'Varsity Gold',type:'shirt',value:5,price:240},{id:'pants-3',name:'Urban Olive',type:'pants',value:3,price:140},{id:'plant',name:'Monstera',type:'furniture',price:120},{id:'sofa',name:'Sofá Cloud',type:'furniture',price:300},{id:'lamp',name:'Luminária Aura',type:'furniture',price:160},{id:'rug',name:'Tapete Studio',type:'furniture',price:150},{id:'table',name:'Mesa Nordic',type:'furniture',price:180}];
const free=['bed','chair','desk'];
const blocked='NOT EXISTS(SELECT 1 FROM world_blocks b WHERE (b.uid=? AND b.target=p.uid) OR (b.uid=p.uid AND b.target=?))';
const starter=JSON.stringify([{item:'bed',x:1,y:1},{item:'desk',x:7,y:1},{item:'chair',x:7,y:3}]);
async function roomAccess(db:Database,uid:string,room:string){
 const fixed=publicRooms.find(r=>r.id===room);if(fixed)return {...fixed,owner:null,decor:'[]'};
 if(!room.startsWith('home:'))return null;
 const owner=userId(room.slice(5));if(!owner)return null;
 const r=await db.prepare('SELECT * FROM world_rooms WHERE owner=? AND (public=1 OR owner=?) AND NOT EXISTS(SELECT 1 FROM world_blocks WHERE (uid=? AND target=?) OR (uid=? AND target=?))').bind(owner,uid,owner,uid,uid,owner).first<{owner:string;title:string;public:number;decor:string}>();
 return r?{id:room,name:r.title,kind:'home',owner:r.owner,decor:r.decor}:null;
}
async function profile(db:Database,uid:string,target:string){
 return db.prepare('SELECT p.*, (SELECT COUNT(*) FROM world_follows WHERE target=p.uid) followers,(SELECT COUNT(*) FROM world_follows WHERE uid=p.uid) following,(SELECT COUNT(*) FROM world_posts WHERE uid=p.uid) posts,EXISTS(SELECT 1 FROM world_follows WHERE uid=? AND target=p.uid) followed, (SELECT COUNT(*) FROM world_visits WHERE owner=p.uid) visits FROM world_profiles p WHERE p.uid=? AND '+blocked).bind(uid,target,uid,uid).first();
}
async function snapshot(db:Database,uid:string,room:string){
 const r=await roomAccess(db,uid,room);if(!r)return err('Quarto privado ou indisponível.',403);
 const now=Date.now();
 const [players,chat]=await Promise.all([
 db.prepare('SELECT p.uid,p.name,p.skin,p.hair,p.shirt,p.pants,s.x,s.y,s.emote FROM world_presence s JOIN world_profiles p ON p.uid=s.uid WHERE s.room=? AND s.seen>? AND '+blocked+' ORDER BY s.seen DESC LIMIT 40').bind(room,now-30000,uid,uid).all(),
 db.prepare('SELECT c.id,c.uid,p.name,c.body,c.created FROM world_chat c JOIN world_profiles p ON p.uid=c.uid WHERE c.room=? AND '+blocked+' ORDER BY c.id DESC LIMIT 35').bind(room,uid,uid).all()
 ]);
 return json({room:{...r,decor:JSON.parse(r.decor)},players:players.results,chat:chat.results.reverse()});
}
export async function worldApi(db:Database,uid:string,body:Record<string,unknown>){
 await init(db);
 const op=body.op,now=Date.now();
 if(op==='init'){
  const name=str(body.name,32)||'Jogador';
  await db.batch([db.prepare('INSERT OR IGNORE INTO world_profiles(uid,name,created) VALUES(?,?,?)').bind(uid,name,now),db.prepare('INSERT OR IGNORE INTO world_rooms(owner,title,decor) VALUES(?,?,?)').bind(uid,'Meu apartamento',starter)]);
  if(!await account(db,uid))await start(db,uid);
 }
 const me=await profile(db,uid,uid);if(!me)return err('Crie seu personagem primeiro.',409);
 if(op==='init'||op==='me'){
  const [owned,home,coins]=await Promise.all([db.prepare('SELECT item FROM world_owned WHERE uid=?').bind(uid).all<{item:string}>(),db.prepare('SELECT * FROM world_rooms WHERE owner=?').bind(uid).first(),account(db,uid)]);
  return json({me,home,coins:coins?.coins??0,owned:owned.results.map(x=>x.item),catalog,rooms:publicRooms});
 }
 if(op==='join'||op==='sync'||op==='move'){
  const room=str(body.room,32)||'plaza';const access=await roomAccess(db,uid,room);if(!access)return err('Quarto privado ou indisponível.',403);
  const old=await db.prepare('SELECT room,x,y,emote FROM world_presence WHERE uid=?').bind(uid).first<{room:string;x:number;y:number;emote:string}>();
  if(op==='join'&&access.owner&&access.owner!==uid)await db.prepare('INSERT INTO world_visits(owner,visitor,seen) VALUES(?,?,?) ON CONFLICT(owner,visitor) DO UPDATE SET seen=excluded.seen').bind(access.owner,uid,now).run();
  const x=op==='move'?int(body.x,0,9):null,y=op==='move'?int(body.y,0,9):null;
  if(op==='move'&&(x===null||y===null))return err('Posição inválida.');
  const same=old?.room===room;
  if(op!=='join'&&!same)return err('Entre na sala primeiro.',409);
  const requested=['idle','dance','wave','sit'].includes(String(body.emote))?String(body.emote):null;
  if(op==='join'){
   await db.prepare('INSERT INTO world_presence(uid,room,x,y,emote,seen) VALUES(?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,emote=excluded.emote,seen=excluded.seen').bind(uid,room,same?old.x:5,same?old.y:8,requested??(same?old.emote:'idle'),now).run();
  }else if(op==='move'){
   await db.prepare('UPDATE world_presence SET x=?,y=?,emote=COALESCE(?,emote),seen=? WHERE uid=? AND room=?').bind(x,y,requested,now,uid,room).run();
  }else{
   await db.prepare('UPDATE world_presence SET emote=COALESCE(?,emote),seen=? WHERE uid=? AND room=?').bind(requested,now,uid,room).run();
  }
  return snapshot(db,uid,room);
 }
 if(op==='chat'){
  const room=str(body.room,32),message=str(body.text,220);
  if(!message||!await roomAccess(db,uid,room))return err('Mensagem ou sala inválida.');
  const result=await db.prepare('INSERT INTO world_chat(room,uid,body,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM world_presence WHERE uid=? AND room=? AND seen>?) AND NOT EXISTS(SELECT 1 FROM world_chat WHERE uid=? AND created>?)').bind(room,uid,message,now,uid,room,now-30000,uid,now-1500).run();
  if(!result.meta.changes)return err('Aguarde antes de enviar outra mensagem.',429);
  return snapshot(db,uid,room);
 }
 if(op==='rooms'){
  const r=await db.prepare('SELECT r.owner,r.title,p.name,(SELECT COUNT(*) FROM world_presence WHERE room=\'home:\'||r.owner AND seen>?) online FROM world_rooms r JOIN world_profiles p ON p.uid=r.owner WHERE r.public=1 AND '+blocked+' ORDER BY online DESC,r.owner LIMIT 50').bind(now-30000,uid,uid).all();
  return json({rooms:r.results});
 }
 if(op==='room-save'){
  const title=str(body.title,40);if(!title||!Array.isArray(body.decor)||body.decor.length>24)return err('Decoração inválida.');
  const owned=await db.prepare('SELECT item FROM world_owned WHERE uid=?').bind(uid).all<{item:string}>();
  const allowed=new Set([...free,...owned.results.map(r=>r.item).filter(i=>catalog.some(c=>c.id===i&&c.type==='furniture'))]);
  const positions=new Set<string>(),used=new Set<string>(),decor=[];
  for(const v of body.decor){if(!v||typeof v!=='object')return err('Item inválido.');const o=v as Record<string,unknown>;const item=str(o.item,20),x=int(o.x,0,9),y=int(o.y,0,9);if(!allowed.has(item)||x===null||y===null||positions.has(x+':'+y)||used.has(item))return err('Item indisponível ou posição ocupada.');positions.add(x+':'+y);used.add(item);decor.push({item,x,y});}
  await db.prepare('UPDATE world_rooms SET title=?,public=?,decor=? WHERE owner=?').bind(title,body.public===true?1:0,JSON.stringify(decor),uid).run();return json({ok:true});
 }
 if(op==='profile') {const target=userId(body.target)||uid;const p=await profile(db,uid,target);return p?json({profile:p}):err('Perfil indisponível.',404);}
 if(op==='profile-save'){
  const name=str(body.name,32),bio=str(body.bio,180),skin=int(body.skin,0,4),hair=int(body.hair,0,4),shirt=int(body.shirt,0,5),pants=int(body.pants,0,3);
  if(!name||skin===null||hair===null||shirt===null||pants===null)return err('Aparência inválida.');
  const owned=await db.prepare('SELECT item FROM world_owned WHERE uid=?').bind(uid).all<{item:string}>();
  const items=new Set(owned.results.map(r=>r.item));
  if((shirt>2&&!items.has('shirt-'+shirt))||(pants>2&&!items.has('pants-'+pants)))return err('Roupa não adquirida.');
  await db.prepare('UPDATE world_profiles SET name=?,bio=?,skin=?,hair=?,shirt=?,pants=? WHERE uid=?').bind(name,bio,skin,hair,shirt,pants,uid).run();return json({ok:true});
 }
 if(op==='follow'||op==='block'){
  const target=userId(body.target);if(!target||target===uid)return err('Perfil inválido.');
  if(op==='follow'&&!await profile(db,uid,target))return err('Perfil indisponível.');
  const table=op==='follow'?'world_follows':'world_blocks';
  if(body.on===false)await db.prepare('DELETE FROM '+table+' WHERE uid=? AND target=?').bind(uid,target).run();
  else if(op==='block')await db.batch([db.prepare('INSERT OR IGNORE INTO world_blocks(uid,target) VALUES(?,?)').bind(uid,target),db.prepare('DELETE FROM world_follows WHERE (uid=? AND target=?) OR (uid=? AND target=?)').bind(uid,target,target,uid)]);
  else await db.prepare('INSERT OR IGNORE INTO world_follows(uid,target) VALUES(?,?)').bind(uid,target).run();
  return json({ok:true});
 }
 if(op==='blocks'){const rows=await db.prepare('SELECT p.uid,p.name FROM world_blocks b JOIN world_profiles p ON p.uid=b.target WHERE b.uid=? LIMIT 100').bind(uid).all();return json({blocks:rows.results});}
 if(op==='report'){
  const target=userId(body.target),reason=str(body.reason,300);if(!target||target===uid||!reason)return err('Denúncia inválida.');
  const result=await db.prepare('INSERT INTO world_reports(uid,target,reason,created) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM world_reports WHERE uid=? AND target=? AND created>?)').bind(uid,target,reason,now,uid,target,now-3600000).run();return result.meta.changes?json({ok:true}):err('Denúncia já registrada recentemente.',429);
 }
 if(op==='feed'){
  const page=int(body.page,0,100)??0;
  const rows=await db.prepare('SELECT w.id,w.uid,w.body,w.room,w.created,p.name,p.skin,p.hair,p.shirt,p.pants,(SELECT COUNT(*) FROM world_likes WHERE post=w.id) likes,EXISTS(SELECT 1 FROM world_likes WHERE post=w.id AND uid=?) liked,(SELECT COUNT(*) FROM world_comments WHERE post=w.id) comments FROM world_posts w JOIN world_profiles p ON p.uid=w.uid WHERE '+blocked+(body.following===true?' AND (w.uid=? OR EXISTS(SELECT 1 FROM world_follows WHERE uid=? AND target=w.uid))':'')+' ORDER BY w.id DESC LIMIT 15 OFFSET ?').bind(...(body.following===true?[uid,uid,uid,uid,uid,page*15]:[uid,uid,uid,page*15])).all();return json({posts:rows.results});
 }
 if(op==='post'){
  const message=str(body.text,500),room=str(body.room,32);if(!message)return err('Escreva uma publicação.');
  const share=room&&await roomAccess(db,uid,room)?room:null;
  const r=await db.prepare('INSERT INTO world_posts(uid,body,room,created) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM world_posts WHERE uid=? AND created>?)').bind(uid,message,share,now,uid,now-10000).run();return r.meta.changes?json({ok:true}):err('Aguarde 10 segundos.',429);
 }
 if(op==='like'||op==='comment'||op==='comments'||op==='delete-post'){
  const post=int(body.post,1,2147483647);if(post===null)return err('Publicação inválida.');
  const visible=await db.prepare('SELECT w.uid FROM world_posts w JOIN world_profiles p ON p.uid=w.uid WHERE w.id=? AND '+blocked).bind(post,uid,uid).first<{uid:string}>();if(!visible)return err('Publicação indisponível.',404);
  if(op==='delete-post'){if(visible.uid!==uid)return err('Sem permissão.',403);await db.batch([db.prepare('DELETE FROM world_likes WHERE post=?').bind(post),db.prepare('DELETE FROM world_comments WHERE post=?').bind(post),db.prepare('DELETE FROM world_posts WHERE id=? AND uid=?').bind(post,uid)]);return json({ok:true});}
  if(op==='like'){await (body.on===false?db.prepare('DELETE FROM world_likes WHERE post=? AND uid=?'):db.prepare('INSERT OR IGNORE INTO world_likes(post,uid) VALUES(?,?)')).bind(post,uid).run();return json({ok:true});}
  if(op==='comment'){const message=str(body.text,250);if(!message)return err('Comentário vazio.');const r=await db.prepare('INSERT INTO world_comments(post,uid,body,created) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM world_comments WHERE uid=? AND created>?)').bind(post,uid,message,now,uid,now-2000).run();if(!r.meta.changes)return err('Aguarde antes de comentar.',429);}
  const r=await db.prepare('SELECT c.id,c.uid,c.body,c.created,p.name FROM world_comments c JOIN world_profiles p ON p.uid=c.uid WHERE c.post=? AND '+blocked+' ORDER BY c.id DESC LIMIT 30').bind(post,uid,uid).all();return json({comments:r.results.reverse()});
 }
 if(op==='purchase'){
  const item=catalog.find(i=>i.id===body.item);if(!item)return err('Produto inexistente.');
  const nonce=crypto.randomUUID();
  const results=await db.batch([db.prepare('UPDATE users SET coins=coins-?,purchase_nonce=? WHERE user_id=? AND coins>=? AND NOT EXISTS(SELECT 1 FROM world_owned WHERE uid=? AND item=?)').bind(item.price,nonce,uid,item.price,uid,item.id),db.prepare('INSERT INTO world_owned(uid,item) SELECT ?,? WHERE EXISTS(SELECT 1 FROM users WHERE user_id=? AND purchase_nonce=?)').bind(uid,item.id,uid,nonce)]);
  return results[1].meta.changes?json({ok:true}):err('Saldo insuficiente ou produto já adquirido.',409);
 }
 if(op==='daily'){const result=await daily(db,uid);return result.ok?json({ok:true,coins:result.coins}):err('Recompensa ainda indisponível.',409);}
 return err('Ação desconhecida.');
}
