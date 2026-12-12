import {arcadeApi} from './world-arcade.ts';
import {socialInit,socialApi} from './world-social.ts';
import {communityGate,communityApi} from './world-community.ts';
import type {Database} from './types.ts';
import {account,start,daily} from './storage.ts';

const schema=[
 'CREATE TABLE IF NOT EXISTS world_avatar_details (uid TEXT PRIMARY KEY,body INTEGER NOT NULL DEFAULT 0,shoes INTEGER NOT NULL DEFAULT 0,accessory INTEGER NOT NULL DEFAULT 0,expression INTEGER NOT NULL DEFAULT 0)',
 'CREATE TABLE IF NOT EXISTS world_room_styles (owner TEXT PRIMARY KEY,floor INTEGER NOT NULL DEFAULT 0,wall INTEGER NOT NULL DEFAULT 0)',
 'CREATE TABLE IF NOT EXISTS world_games (id TEXT PRIMARY KEY,host TEXT NOT NULL,guest TEXT,board TEXT NOT NULL DEFAULT \'.........\',turn TEXT NOT NULL DEFAULT \'X\',status TEXT NOT NULL DEFAULT \'waiting\',winner TEXT,created INTEGER NOT NULL,updated INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS world_games_status ON world_games(status,updated)',
 'CREATE TABLE IF NOT EXISTS world_stories (id INTEGER PRIMARY KEY AUTOINCREMENT,uid TEXT NOT NULL,body TEXT NOT NULL,photo TEXT,created INTEGER NOT NULL)',
 'CREATE INDEX IF NOT EXISTS world_stories_time ON world_stories(created)',
 'CREATE TABLE IF NOT EXISTS world_post_photos (post INTEGER PRIMARY KEY,photo TEXT NOT NULL)',
 'CREATE TABLE IF NOT EXISTS world_listings (id TEXT PRIMARY KEY,seller TEXT NOT NULL,item TEXT NOT NULL,price INTEGER NOT NULL,status TEXT NOT NULL DEFAULT \'active\',buyer TEXT,nonce TEXT,created INTEGER NOT NULL)',
 'CREATE UNIQUE INDEX IF NOT EXISTS world_listing_active ON world_listings(seller,item) WHERE status=\'active\'',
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
const publicRooms=[{id:'plaza',name:'Central Plaza',description:'Praça e jardim',kind:'plaza'},{id:'cafe',name:'Café Aurora',description:'Café e lounge',kind:'cafe'},{id:'club',name:'Studio Night',description:'Música e dança',kind:'club'},{id:'mall',name:'World Shopping',description:'Moda, vitrines e design',kind:'mall'},{id:'garden',name:'Garden House',description:'Jardim social e descanso',kind:'garden'}];
const catalog=[{id:'shirt-3',name:'Lavender Club',type:'shirt',value:3,price:180},{id:'shirt-4',name:'Mint Society',type:'shirt',value:4,price:180},{id:'shirt-5',name:'Varsity Gold',type:'shirt',value:5,price:240},{id:'pants-3',name:'Urban Olive',type:'pants',value:3,price:140},{id:'plant',name:'Monstera',type:'furniture',price:120},{id:'sofa',name:'Sofá Cloud',type:'furniture',price:300},{id:'lamp',name:'Luminária Aura',type:'furniture',price:160},{id:'rug',name:'Tapete Studio',type:'furniture',price:150},{id:'table',name:'Mesa Nordic',type:'furniture',price:180},{"id":"bookshelf","name":"Estante Archive","type":"furniture","price":260},{"id":"tv","name":"TV Frame","type":"furniture","price":320},{"id":"console","name":"Console Arcade","type":"furniture","price":280},{"id":"mirror","name":"Espelho Halo","type":"furniture","price":130},{"id":"dresser","name":"Cômoda Oak","type":"furniture","price":230},{"id":"record","name":"Vitrola Studio","type":"furniture","price":260},{"id":"aquarium","name":"Aquário Blue","type":"furniture","price":340},{"id":"beanbag","name":"Pufe Mochi","type":"furniture","price":140},{"id":"clock","name":"Relógio Orbit","type":"furniture","price":120},{"id":"planter","name":"Jardineira Green","type":"furniture","price":170},{"id":"streetlight","name":"Poste City","type":"furniture","price":210},{"id":"speaker","name":"Caixa Sound","type":"furniture","price":220},{"id":"coffee-machine","name":"Cafeteira Aurora","type":"furniture","price":290},{"id":"dj","name":"Mesa DJ Night","type":"furniture","price":420},{"id":"floorcushion","name":"Almofada Tatami","type":"furniture","price":90},{"id":"nightstand","name":"Criado Moon","type":"furniture","price":130},{"id":"wardrobe","name":"Armário Maison","type":"furniture","price":280},{"id":"stool","name":"Banco Porto","type":"furniture","price":100},{"id":"vase","name":"Vaso Ceramic","type":"furniture","price":85},{"id":"flower","name":"Arranjo Bloom","type":"furniture","price":110},{"id":"bookpile","name":"Livros Edition","type":"furniture","price":75},{"id":"laptop","name":"Notebook Air","type":"furniture","price":260},{"id":"pc","name":"Desktop Pixel","type":"furniture","price":400},{"id":"headphones","name":"Fone Studio","type":"furniture","price":145},{"id":"guitar","name":"Guitarra Sunset","type":"furniture","price":290},{"id":"piano","name":"Piano Ivory","type":"furniture","price":480},{"id":"chest","name":"Baú Heritage","type":"furniture","price":180},{"id":"bicycle","name":"Bicicleta Sunday","type":"furniture","price":300},{"id":"ottoman","name":"Pufe Nordic","type":"furniture","price":120},{"id":"beanlamp","name":"Luz Mushroom","type":"furniture","price":140},{"id":"cactus","name":"Cacto Desert","type":"furniture","price":110},{"id":"artframe","name":"Quadro Abstract","type":"furniture","price":155},{"id":"shirt-6","name":"Oversized Noir","type":"shirt","value":6,"price":190},{"id":"shirt-7","name":"Tokyo Zip","type":"shirt","value":7,"price":250},{"id":"shirt-8","name":"Coastal Polo","type":"shirt","value":8,"price":180},{"id":"shirt-9","name":"Studio Stripe","type":"shirt","value":9,"price":190},{"id":"shirt-10","name":"Racing Jacket","type":"shirt","value":10,"price":280},{"id":"shirt-11","name":"Sunday Knit","type":"shirt","value":11,"price":220},{"id":"shirt-12","name":"Cropped Sunset","type":"shirt","value":12,"price":180},{"id":"shirt-13","name":"Layered Metro","type":"shirt","value":13,"price":240},{"id":"shirt-14","name":"Skater Club","type":"shirt","value":14,"price":210},{"id":"shirt-15","name":"Forest Utility","type":"shirt","value":15,"price":260},{"id":"shirt-16","name":"College Cream","type":"shirt","value":16,"price":230},{"id":"shirt-17","name":"Windbreaker","type":"shirt","value":17,"price":270},{"id":"shirt-18","name":"Retro Track","type":"shirt","value":18,"price":240},{"id":"shirt-19","name":"Founder Edition","type":"shirt","value":19,"price":480},{"id":"pants-4","name":"Denim Blue","type":"pants","value":4,"price":160},{"id":"pants-5","name":"Cargo Stone","type":"pants","value":5,"price":220},{"id":"pants-6","name":"Wide Noir","type":"pants","value":6,"price":190},{"id":"pants-7","name":"Track Navy","type":"pants","value":7,"price":180},{"id":"pants-8","name":"Shorts Sand","type":"pants","value":8,"price":150},{"id":"pants-9","name":"Baggy Denim","type":"pants","value":9,"price":210},{"id":"pants-10","name":"Pleated Grey","type":"pants","value":10,"price":220},{"id":"pants-11","name":"Founder Cargo","type":"pants","value":11,"price":320}];
const free=['bed','chair','desk'];
// Only small JPEGs generated by the camera. Never serve SVG or arbitrary markup.
function photoData(v:unknown):string|null{
 if(typeof v!=='string'||v.length>48000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(v))return null;
 try{const raw=atob(v.slice(23));if(raw.length<4||raw.charCodeAt(0)!==255||raw.charCodeAt(1)!==216||raw.charCodeAt(raw.length-2)!==255||raw.charCodeAt(raw.length-1)!==217)return null;}catch{return null;}
 return v;
}
const blocked='NOT EXISTS(SELECT 1 FROM world_blocks b WHERE (b.uid=? AND b.target=p.uid) OR (b.uid=p.uid AND b.target=?))';
const starter=JSON.stringify([{item:'bed',x:1,y:1},{item:'desk',x:7,y:1},{item:'chair',x:7,y:3}]);
async function roomAccess(db:Database,uid:string,room:string){
 const fixed=publicRooms.find(r=>r.id===room);if(fixed)return {...fixed,owner:null,decor:'[]'};
 if(!room.startsWith('home:'))return null;
 const owner=userId(room.slice(5));if(!owner)return null;
 const r=await db.prepare('SELECT * FROM world_rooms WHERE owner=? AND (public=1 OR owner=?) AND NOT EXISTS(SELECT 1 FROM world_blocks WHERE (uid=? AND target=?) OR (uid=? AND target=?))').bind(owner,uid,owner,uid,uid,owner).first<{owner:string;title:string;public:number;decor:string}>();
 if(!r)return null;
 const style=await db.prepare('SELECT floor,wall FROM world_room_styles WHERE owner=?').bind(owner).first<{floor:number;wall:number}>();
 return {id:room,name:r.title,kind:'home',owner:r.owner,decor:r.decor,floor:style?.floor??0,wall:style?.wall??0};
}
async function profile(db:Database,uid:string,target:string){
 return db.prepare('SELECT p.*, COALESCE((SELECT json_object(\'body\',g.body,\'shoes\',g.shoes,\'accessory\',g.accessory,\'expression\',g.expression) FROM world_avatar_details g WHERE g.uid=p.uid),\'{}\') gear, (SELECT json_object(\'id\',d.id,\'base\',d.base,\'color\',d.color,\'pattern\',d.pattern) FROM world_equipped_design e JOIN world_designs d ON d.id=e.design WHERE e.uid=p.uid AND d.status=\'approved\') design, (SELECT COUNT(*) FROM world_follows WHERE target=p.uid) followers,(SELECT COUNT(*) FROM world_follows WHERE uid=p.uid) following,(SELECT COUNT(*) FROM world_posts WHERE uid=p.uid) posts,EXISTS(SELECT 1 FROM world_follows WHERE uid=? AND target=p.uid) followed, (SELECT COUNT(*) FROM world_visits WHERE owner=p.uid) visits FROM world_profiles p WHERE p.uid=? AND '+blocked).bind(uid,target,uid,uid).first();
}
type Cell={x:number;y:number};
const seats:Record<string,number[][]>={plaza:[[2,4],[7,4]],cafe:[[4,3],[7,3],[1,6],[4,8]],club:[[0,5],[9,5]],mall:[[3,8]],garden:[[3,5],[6,5]]};
const roomObstacles:Record<string,number[][]>={
 plaza:[[0,0],[9,0],[0,9],[9,9],[4,4],[2,4],[7,4],[2,1],[7,1],[2,8],[7,8],[3,2],[6,7],[1,6],[8,3],[8,1]],
 cafe:[[0,1],[1,1],[2,1],[4,2],[4,3],[7,2],[7,3],[1,6],[4,7],[4,8],[0,0],[9,0],[9,8]],
 club:[[0,0],[9,0],[4,0],[2,0],[3,0],[0,5],[9,5],[1,8],[8,8],[0,9],[9,9]],
 mall:[[1,1],[3,1],[5,1],[7,1],[0,4],[9,4],[2,6],[8,6],[3,8],[7,8]],
 garden:[[0,0],[9,0],[0,9],[9,9],[4,4],[2,2],[7,2],[2,7],[7,7],[3,5],[6,5],[1,4],[8,4]]
};
function obstacles(kind:string,decor:string):Cell[]{
 if(kind==='home')return (JSON.parse(decor) as {item:string;x:number;y:number}[]).filter(o=>o.item!=='rug').map(({x,y})=>({x,y}));
 return (roomObstacles[kind]||[]).map(([x,y])=>({x,y}));
}
function reachable(start:Cell,end:Cell,blocked:Cell[]):boolean{
 const solid=new Set(blocked.map(c=>c.x+':'+c.y));if(solid.has(end.x+':'+end.y))return false;
 const q=[start],seen=new Set([start.x+':'+start.y]);for(let i=0;i<q.length;i++){const c=q[i];if(c.x===end.x&&c.y===end.y)return true;for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=c.x+dx,y=c.y+dy,k=x+':'+y;if(x>=0&&x<10&&y>=0&&y<10&&!solid.has(k)&&!seen.has(k)){seen.add(k);q.push({x,y})}}}return false;
}
async function snapshot(db:Database,uid:string,room:string){
 const r=await roomAccess(db,uid,room);if(!r)return err('Quarto privado ou indisponível.',403);
 const now=Date.now();
 const [players,chat]=await Promise.all([
 db.prepare('SELECT p.uid,p.name,p.skin,p.hair,p.shirt,p.pants,COALESCE((SELECT json_object(\'body\',g.body,\'shoes\',g.shoes,\'accessory\',g.accessory,\'expression\',g.expression) FROM world_avatar_details g WHERE g.uid=p.uid),\'{}\') gear,s.x,s.y,s.emote,(SELECT json_object(\'id\',d.id,\'base\',d.base,\'color\',d.color,\'pattern\',d.pattern) FROM world_equipped_design e JOIN world_designs d ON d.id=e.design WHERE e.uid=p.uid AND d.status=\'approved\') design,(SELECT kind FROM world_pet WHERE uid=p.uid AND visible=1) pet FROM world_presence s JOIN world_profiles p ON p.uid=s.uid WHERE s.room=? AND s.seen>? AND '+blocked+' ORDER BY s.seen DESC LIMIT 40').bind(room,now-30000,uid,uid).all(),
 db.prepare('SELECT c.id,c.uid,p.name,c.body,c.created FROM world_chat c JOIN world_profiles p ON p.uid=c.uid WHERE c.room=? AND '+blocked+' ORDER BY c.id DESC LIMIT 35').bind(room,uid,uid).all()
 ]);
 return json({room:{...r,decor:JSON.parse(r.decor),blocked:obstacles(r.kind,r.decor),seats:r.kind==='home'?(JSON.parse(r.decor) as {item:string;x:number;y:number}[]).filter(o=>['chair','sofa','bed','beanbag','stool','ottoman','floorcushion'].includes(o.item)).map(({x,y})=>({x,y})):(seats[r.kind]||[]).map(([x,y])=>({x,y}))},players:players.results,chat:chat.results.reverse()});
}
export async function worldApi(db:Database,uid:string,body:Record<string,unknown>,staffIds?:string){
 await init(db);
 const gate=await communityGate(db,uid,body.op,staffIds);if(gate.denied)return gate.denied;
 const op=body.op,now=Date.now();
 if(op==='init'){
  const name=str(body.name,32)||'Jogador';
  await db.batch([db.prepare('INSERT OR IGNORE INTO world_profiles(uid,name,created) VALUES(?,?,?)').bind(uid,name,now),db.prepare('INSERT OR IGNORE INTO world_rooms(owner,title,decor) VALUES(?,?,?)').bind(uid,'Meu apartamento',starter)]);
  if(!await account(db,uid))await start(db,uid);
 }
 const me=await profile(db,uid,uid);if(!me)return err('Crie seu personagem primeiro.',409);
 await socialInit(db);
 const arcade=await arcadeApi(db,uid,body);if(arcade)return arcade;
 const social=await socialApi(db,uid,body);if(social)return social;
 const community=await communityApi(db,uid,body,gate.staff);if(community)return community;
 if(op==='init'||op==='me'){
  const [owned,home,coins]=await Promise.all([db.prepare('SELECT item FROM world_owned WHERE uid=?').bind(uid).all<{item:string}>(),db.prepare('SELECT * FROM world_rooms WHERE owner=?').bind(uid).first(),account(db,uid)]);
  return json({me,home,coins:coins?.coins??0,owned:owned.results.map(x=>x.item),catalog,rooms:publicRooms});
 }
 if(op==='join'||op==='sync'||op==='move'||op==='interact'){
  const room=str(body.room,32)||'plaza';const access=await roomAccess(db,uid,room);if(!access)return err('Quarto privado ou indisponível.',403);
  const old=await db.prepare('SELECT room,x,y,emote FROM world_presence WHERE uid=?').bind(uid).first<{room:string;x:number;y:number;emote:string}>();
  if(op==='join'&&access.owner&&access.owner!==uid)await db.prepare('INSERT INTO world_visits(owner,visitor,seen) VALUES(?,?,?) ON CONFLICT(owner,visitor) DO UPDATE SET seen=excluded.seen').bind(access.owner,uid,now).run();
  const x=op==='move'||op==='interact'?int(body.x,0,9):null,y=op==='move'||op==='interact'?int(body.y,0,9):null;
  if((op==='move'||op==='interact')&&(x===null||y===null))return err('Posição inválida.');
  const same=old?.room===room;
  const solid=obstacles(access.kind,access.decor);
  if(op==='interact'){
   if(!same||x===null||y===null)return err('Entre na sala primeiro.',409);
   const seat=access.kind==='home'?(JSON.parse(access.decor) as {item:string;x:number;y:number}[]).some(o=>o.x===x&&o.y===y&&['chair','sofa','bed','beanbag','stool','ottoman','floorcushion'].includes(o.item)):(seats[access.kind]||[]).some(([a,b])=>a===x&&b===y);
   if(!seat||!reachable({x:old.x,y:old.y},{x,y},solid.filter(p=>p.x!==x||p.y!==y)))return err('Esse objeto não permite sentar.',409);
   await db.prepare('UPDATE world_presence SET x=?,y=?,emote=?,seen=? WHERE uid=? AND room=?').bind(x,y,'sit',now,uid,room).run();return snapshot(db,uid,room);
  }
  if(op==='move'&&same&&x!==null&&y!==null&&!reachable({x:old.x,y:old.y},{x,y},solid))return err('Caminho bloqueado por mobiliário.',409);
  const occupied=op==='join'?(await db.prepare('SELECT x,y FROM world_presence WHERE room=? AND uid<>? AND seen>?').bind(room,uid,now-30000).all<Cell>()).results:[];
  const spawn=Array.from({length:100},(_,i)=>({x:i%10,y:Math.floor(i/10)})).sort((a,b)=>Math.abs(a.x-5)+Math.abs(a.y-8)-Math.abs(b.x-5)-Math.abs(b.y-8)).find(p=>![...solid,...occupied].some(s=>s.x===p.x&&s.y===p.y))||{x:5,y:8};
  const keep=same&&!solid.some(s=>s.x===old.x&&s.y===old.y);
  if(op!=='join'&&!same)return err('Entre na sala primeiro.',409);
  const requested=['idle','dance','wave','sit','cheer','laugh'].includes(String(body.emote))?String(body.emote):null;
  if(op==='join'){
   await db.prepare('INSERT INTO world_presence(uid,room,x,y,emote,seen) VALUES(?,?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET room=excluded.room,x=excluded.x,y=excluded.y,emote=excluded.emote,seen=excluded.seen').bind(uid,room,keep?old.x:spawn.x,keep?old.y:spawn.y,requested??(same?old.emote:'idle'),now).run();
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
  const reserved=await db.prepare("SELECT item FROM world_listings WHERE seller=? AND status='active'").bind(uid).all<{item:string}>();
  const allowed=new Set([...free,...owned.results.map(r=>r.item).filter(i=>catalog.some(c=>c.id===i&&c.type==='furniture')&&!reserved.results.some(r=>r.item===i))]);
  const positions=new Set<string>(),used=new Set<string>(),decor=[];
  for(const v of body.decor){if(!v||typeof v!=='object')return err('Item inválido.');const o=v as Record<string,unknown>;const item=str(o.item,20),x=int(o.x,0,9),y=int(o.y,0,9);if(!allowed.has(item)||x===null||y===null||positions.has(x+':'+y)||used.has(item))return err('Item indisponível ou posição ocupada.');positions.add(x+':'+y);used.add(item);const rotation=int(o.rotation??0,0,1);if(rotation===null)return err('Rotação inválida.');decor.push({item,x,y,rotation});}
  const floor=int(body.floor??0,0,5),wall=int(body.wall??0,0,5);if(floor===null||wall===null)return err('Acabamento inválido.');
  await db.batch([db.prepare('UPDATE world_rooms SET title=?,public=?,decor=? WHERE owner=?').bind(title,body.public===true?1:0,JSON.stringify(decor),uid),db.prepare('INSERT INTO world_room_styles(owner,floor,wall) VALUES(?,?,?) ON CONFLICT(owner) DO UPDATE SET floor=excluded.floor,wall=excluded.wall').bind(uid,floor,wall)]);return json({ok:true});
 }
 if(op==='profile') {const target=userId(body.target)||uid;const p=await profile(db,uid,target);return p?json({profile:p}):err('Perfil indisponível.',404);}
 if(op==='profile-save'){
  const name=str(body.name,32),bio=str(body.bio,180),skin=int(body.skin,0,7),hair=int(body.hair,0,15),shirt=int(body.shirt,0,19),pants=int(body.pants,0,11);
  if(!name||skin===null||hair===null||shirt===null||pants===null)return err('Aparência inválida.');
  const owned=await db.prepare('SELECT item FROM world_owned WHERE uid=?').bind(uid).all<{item:string}>();
  const items=new Set(owned.results.map(r=>r.item));
  if((shirt>2&&!items.has('shirt-'+shirt))||(pants>2&&!items.has('pants-'+pants)))return err('Roupa não adquirida.');
  const bodyType=int(body.bodyType??0,0,1),shoes=int(body.shoes??0,0,9),accessory=int(body.accessory??0,0,19),expression=int(body.expression??0,0,11);if(bodyType===null||shoes===null||accessory===null||expression===null)return err('Acessório inválido.');
  await db.batch([db.prepare('UPDATE world_profiles SET name=?,bio=?,skin=?,hair=?,shirt=?,pants=? WHERE uid=?').bind(name,bio,skin,hair,shirt,pants,uid),db.prepare('INSERT INTO world_avatar_details(uid,body,shoes,accessory,expression) VALUES(?,?,?,?,?) ON CONFLICT(uid) DO UPDATE SET body=excluded.body,shoes=excluded.shoes,accessory=excluded.accessory,expression=excluded.expression').bind(uid,bodyType,shoes,accessory,expression)]);return json({ok:true});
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
  const rows=await db.prepare('SELECT w.id,w.uid,w.body,w.room,w.created,(SELECT photo FROM world_post_photos WHERE post=w.id) photo,p.name,p.skin,p.hair,p.shirt,p.pants,COALESCE((SELECT json_object(\'body\',g.body,\'shoes\',g.shoes,\'accessory\',g.accessory,\'expression\',g.expression) FROM world_avatar_details g WHERE g.uid=p.uid),\'{}\') gear,(SELECT json_object(\'id\',d.id,\'base\',d.base,\'color\',d.color,\'pattern\',d.pattern) FROM world_equipped_design e JOIN world_designs d ON d.id=e.design WHERE e.uid=p.uid AND d.status=\'approved\') design,(SELECT COUNT(*) FROM world_likes WHERE post=w.id) likes,EXISTS(SELECT 1 FROM world_likes WHERE post=w.id AND uid=?) liked,(SELECT COUNT(*) FROM world_comments WHERE post=w.id) comments FROM world_posts w JOIN world_profiles p ON p.uid=w.uid WHERE '+blocked+(body.following===true?' AND (w.uid=? OR EXISTS(SELECT 1 FROM world_follows WHERE uid=? AND target=w.uid))':'')+' ORDER BY w.id DESC LIMIT 15 OFFSET ?').bind(...(body.following===true?[uid,uid,uid,uid,uid,page*15]:[uid,uid,uid,page*15])).all();return json({posts:rows.results});
 }
 if(op==='post'){
  const message=str(body.text,500),room=str(body.room,32),photo=photoData(body.photo);if(body.photo&&!photo)return err('Imagem inválida.');if(!message&&!photo)return err('Escreva uma publicação ou tire uma foto.');
  const access=room?await roomAccess(db,uid,room):null;
  const share=access&&(!access.owner||access.owner===uid)?room:null;
  const r=await db.batch([
   db.prepare('INSERT INTO world_posts(uid,body,room,created) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM world_posts WHERE uid=? AND created>?)').bind(uid,message,share,now,uid,now-10000),
   ...(photo?[db.prepare('INSERT OR IGNORE INTO world_post_photos(post,photo) SELECT id,? FROM world_posts WHERE uid=? AND created=?').bind(photo,uid,now)]:[])
  ]);return r[0].meta.changes?json({ok:true}):err('Aguarde 10 segundos.',429);
 }
 if(op==='like'||op==='comment'||op==='comments'||op==='delete-post'){
  const post=int(body.post,1,2147483647);if(post===null)return err('Publicação inválida.');
  const visible=await db.prepare('SELECT w.uid FROM world_posts w JOIN world_profiles p ON p.uid=w.uid WHERE w.id=? AND '+blocked).bind(post,uid,uid).first<{uid:string}>();if(!visible)return err('Publicação indisponível.',404);
  if(op==='delete-post'){if(visible.uid!==uid)return err('Sem permissão.',403);await db.batch([db.prepare('DELETE FROM world_post_photos WHERE post=?').bind(post),db.prepare('DELETE FROM world_likes WHERE post=?').bind(post),db.prepare('DELETE FROM world_comments WHERE post=?').bind(post),db.prepare('DELETE FROM world_posts WHERE id=? AND uid=?').bind(post,uid)]);return json({ok:true});}
  if(op==='like'){await (body.on===false?db.prepare('DELETE FROM world_likes WHERE post=? AND uid=?'):db.prepare('INSERT OR IGNORE INTO world_likes(post,uid) VALUES(?,?)')).bind(post,uid).run();return json({ok:true});}
  if(op==='comment'){const message=str(body.text,250);if(!message)return err('Comentário vazio.');const r=await db.prepare('INSERT INTO world_comments(post,uid,body,created) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM world_comments WHERE uid=? AND created>?)').bind(post,uid,message,now,uid,now-2000).run();if(!r.meta.changes)return err('Aguarde antes de comentar.',429);}
  const r=await db.prepare('SELECT c.id,c.uid,c.body,c.created,p.name FROM world_comments c JOIN world_profiles p ON p.uid=c.uid WHERE c.post=? AND '+blocked+' ORDER BY c.id DESC LIMIT 30').bind(post,uid,uid).all();return json({comments:r.results.reverse()});
 }
 if(op==='games'){
  const rows=await db.prepare("SELECT g.id,g.host,g.guest,g.board,g.turn,g.status,g.winner,g.updated,p.name host_name,q.name guest_name FROM world_games g JOIN world_profiles p ON p.uid=g.host LEFT JOIN world_profiles q ON q.uid=g.guest WHERE (g.host=? OR g.guest=? OR (g.status='waiting' AND g.updated>?)) AND "+blocked+" AND NOT EXISTS(SELECT 1 FROM world_blocks b WHERE (b.uid=? AND b.target=g.guest) OR (b.uid=g.guest AND b.target=?)) ORDER BY CASE WHEN g.status IN ('active','waiting') THEN 0 ELSE 1 END,g.updated DESC LIMIT 30").bind(uid,uid,now-3600000,uid,uid,uid,uid).all();return json({games:rows.results});
 }
 if(op==='game-create'){
  const id=crypto.randomUUID();
  const r=await db.prepare("INSERT INTO world_games(id,host,created,updated) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM world_games WHERE host=? AND status='waiting' AND updated>?) AND NOT EXISTS(SELECT 1 FROM world_games WHERE (host=? OR guest=?) AND status='active')").bind(id,uid,now,now,uid,now-3600000,uid,uid).run();
  return r.meta.changes?json({ok:true,id}):err('Você já tem uma partida aberta.',409);
 }
 if(op==='game-join'){
  const id=str(body.id,40);
  const r=await db.prepare("UPDATE world_games SET guest=?,status='active',updated=? WHERE id=? AND status='waiting' AND updated>? AND host<>? AND NOT EXISTS(SELECT 1 FROM world_blocks WHERE (uid=? AND target=world_games.host) OR (target=? AND uid=world_games.host)) AND NOT EXISTS(SELECT 1 FROM world_games g WHERE (g.host=? OR g.guest=?) AND g.status='active') AND NOT EXISTS(SELECT 1 FROM world_games g WHERE (g.host=world_games.host OR g.guest=world_games.host) AND g.status='active')").bind(uid,now,id,now-3600000,uid,uid,uid,uid,uid).run();
  return r.meta.changes?json({ok:true}):err('Partida indisponível.',409);
 }
 if(op==='game-cancel'){
  const id=str(body.id,40);const r=await db.prepare("UPDATE world_games SET status='cancelled',updated=? WHERE id=? AND ((host=? AND status='waiting') OR ((host=? OR guest=?) AND status='active'))").bind(now,id,uid,uid,uid).run();return r.meta.changes?json({ok:true}):err('Partida indisponível.',409);
 }
 if(op==='game-move'){
  const id=str(body.id,40),cell=int(body.cell,0,8);if(cell===null)return err('Posição inválida.');
  const game=await db.prepare("SELECT * FROM world_games WHERE id=? AND status='active' AND (host=? OR guest=?)").bind(id,uid,uid).first<{host:string;guest:string;turn:string;board:string}>();
  if(!game||game.board[cell]!=='.'||(game.turn==='X'?game.host:game.guest)!==uid)return err('Não é sua vez ou a posição está ocupada.',409);
  const board=game.board.slice(0,cell)+game.turn+game.board.slice(cell+1),won=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]].some(line=>line.every(i=>board[i]===game.turn)),ended=won||!board.includes('.');
  const r=await db.prepare("UPDATE world_games SET board=?,turn=?,status=?,winner=?,updated=? WHERE id=? AND status='active' AND board=? AND turn=? AND NOT EXISTS(SELECT 1 FROM world_blocks WHERE (uid=world_games.host AND target=world_games.guest) OR (uid=world_games.guest AND target=world_games.host))").bind(board,game.turn==='X'?'O':'X',ended?'finished':'active',won?uid:null,now,id,game.board,game.turn).run();return r.meta.changes?json({ok:true}):err('A partida mudou. Atualize o jogo.',409);
 }
 if(op==='stories'){
  const rows=await db.prepare('SELECT s.id,s.uid,s.body,s.photo,s.created,p.name,p.skin,p.hair,p.shirt,p.pants FROM world_stories s JOIN world_profiles p ON p.uid=s.uid WHERE s.created>? AND '+blocked+' ORDER BY s.created DESC LIMIT 25').bind(now-86400000,uid,uid).all();return json({stories:rows.results});
 }
 if(op==='story-add'){
  const message=str(body.text,250),photo=photoData(body.photo);if(body.photo&&!photo)return err('Imagem inválida.');if(!message&&!photo)return err('Escreva ou fotografe seu momento.');
  const r=await db.batch([db.prepare('DELETE FROM world_stories WHERE created<=?').bind(now-86400000),db.prepare('INSERT INTO world_stories(uid,body,photo,created) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM world_stories WHERE uid=? AND created>?)<10 AND NOT EXISTS(SELECT 1 FROM world_stories WHERE uid=? AND created>?)').bind(uid,message,photo,now,uid,now-86400000,uid,now-10000)]);
  return r[1].meta.changes?json({ok:true}):err('Limite de stories ou intervalo mínimo de 10 segundos.',429);
 }
 if(op==='story-delete'){const id=int(body.id,1,2147483647);if(id===null)return err('Story inválido.');await db.prepare('DELETE FROM world_stories WHERE id=? AND uid=?').bind(id,uid).run();return json({ok:true});}
 if(op==='market'){
  const [rows,mine]=await Promise.all([db.prepare("SELECT l.id,l.seller,l.item,l.price,p.name FROM world_listings l JOIN world_profiles p ON p.uid=l.seller WHERE l.status='active' AND "+blocked+" ORDER BY l.created DESC LIMIT 60").bind(uid,uid).all(),db.prepare("SELECT item FROM world_listings WHERE seller=? AND status='active'").bind(uid).all<{item:string}>()]);
  return json({listings:rows.results,reserved:mine.results.map(r=>r.item)});
 }
 if(op==='market-list'){
  const item=catalog.find(i=>i.id===body.item&&i.type==='furniture'),price=int(body.price,50,200000);if(!item||price===null)return err('Produto ou preço inválido.');
  const r=await db.prepare("INSERT OR IGNORE INTO world_listings(id,seller,item,price,created) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM world_owned WHERE uid=? AND item=?) AND NOT EXISTS(SELECT 1 FROM world_rooms r,json_each(r.decor) j WHERE r.owner=? AND json_extract(j.value,'$.item')=?)").bind(crypto.randomUUID(),uid,item.id,price,now,uid,item.id,uid,item.id).run();
  return r.meta.changes?json({ok:true}):err('Retire o móvel do quarto antes de anunciar, ou confira seu inventário.',409);
 }
 if(op==='market-cancel'){
  const r=await db.prepare("UPDATE world_listings SET status='cancelled' WHERE id=? AND seller=? AND status='active'").bind(str(body.id,40),uid).run();return r.meta.changes?json({ok:true}):err('Anúncio indisponível.',409);
 }
 if(op==='market-buy'){
  const id=str(body.id,40),nonce=crypto.randomUUID();
  const r=await db.batch([
   db.prepare("UPDATE world_listings SET status='sold',buyer=?,nonce=? WHERE id=? AND status='active' AND seller<>? AND EXISTS(SELECT 1 FROM users WHERE user_id=? AND coins>=world_listings.price) AND EXISTS(SELECT 1 FROM world_owned WHERE uid=world_listings.seller AND item=world_listings.item) AND NOT EXISTS(SELECT 1 FROM world_owned WHERE uid=? AND item=world_listings.item) AND NOT EXISTS(SELECT 1 FROM world_blocks WHERE (uid=? AND target=world_listings.seller) OR (target=? AND uid=world_listings.seller)) AND NOT EXISTS(SELECT 1 FROM world_rooms r,json_each(r.decor) j WHERE r.owner=world_listings.seller AND json_extract(j.value,'$.item')=world_listings.item)").bind(uid,nonce,id,uid,uid,uid,uid,uid),
   db.prepare('UPDATE users SET coins=coins-(SELECT price FROM world_listings WHERE id=? AND nonce=?) WHERE user_id=? AND EXISTS(SELECT 1 FROM world_listings WHERE id=? AND nonce=?)').bind(id,nonce,uid,id,nonce),
   db.prepare('UPDATE users SET coins=coins+(SELECT CAST(price*0.95 AS INTEGER) FROM world_listings WHERE id=? AND nonce=?) WHERE user_id=(SELECT seller FROM world_listings WHERE id=? AND nonce=?)').bind(id,nonce,id,nonce),
   db.prepare('DELETE FROM world_owned WHERE uid=(SELECT seller FROM world_listings WHERE id=? AND nonce=?) AND item=(SELECT item FROM world_listings WHERE id=? AND nonce=?)').bind(id,nonce,id,nonce),
   db.prepare('INSERT INTO world_owned(uid,item) SELECT ?,item FROM world_listings WHERE id=? AND nonce=?').bind(uid,id,nonce)
  ]);return r[0].meta.changes?json({ok:true}):err('Anúncio indisponível, saldo insuficiente ou item já adquirido.',409);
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
