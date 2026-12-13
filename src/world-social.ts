import type {Database} from './types.ts';
const schema=[
 "CREATE TABLE IF NOT EXISTS world_dm (id INTEGER PRIMARY KEY AUTOINCREMENT,sender TEXT NOT NULL,recipient TEXT NOT NULL,body TEXT NOT NULL,created INTEGER NOT NULL,read_at INTEGER)",
 "CREATE INDEX IF NOT EXISTS world_dm_recipient ON world_dm(recipient,read_at,created)",
 "CREATE INDEX IF NOT EXISTS world_dm_sender ON world_dm(sender,recipient,id)",
 "CREATE TABLE IF NOT EXISTS world_preferences (uid TEXT PRIMARY KEY,dm INTEGER NOT NULL DEFAULT 1,notifications INTEGER NOT NULL DEFAULT 1)",
 "CREATE TABLE IF NOT EXISTS world_notifications_seen (uid TEXT PRIMARY KEY,seen INTEGER NOT NULL)",
 "CREATE TABLE IF NOT EXISTS world_work (uid TEXT PRIMARY KEY,kind TEXT NOT NULL,token TEXT NOT NULL,sequence TEXT NOT NULL,started INTEGER NOT NULL,finished INTEGER NOT NULL DEFAULT 0)",
 "CREATE TABLE IF NOT EXISTS world_work_history (uid TEXT NOT NULL,kind TEXT NOT NULL,day TEXT NOT NULL,total INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(uid,kind,day))"
];
const ready=new WeakMap<Database,Promise<unknown>>();
export async function socialInit(db:Database){let p=ready.get(db);if(!p){p=db.batch(schema.map(s=>db.prepare(s))).catch(e=>{ready.delete(db);throw e});ready.set(db,p)}await p;}
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}});
const err=(s:string,status=400)=>json({error:s},status);
const str=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
const uidOf=(v:unknown)=>typeof v==='string'&&/^\d{15,22}$/.test(v)?v:'';
const visible="NOT EXISTS(SELECT 1 FROM world_blocks b WHERE (b.uid=? AND b.target=p.uid) OR (b.target=? AND b.uid=p.uid)) AND NOT EXISTS(SELECT 1 FROM world_suspensions s WHERE s.uid=p.uid AND s.expires>?)";
async function dmAllowed(db:Database,uid:string,target:string){
 return !!await db.prepare("SELECT p.uid FROM world_profiles p WHERE p.uid=? AND "+visible+" AND COALESCE((SELECT dm FROM world_preferences WHERE uid=p.uid),1)=1 AND EXISTS(SELECT 1 FROM world_follows WHERE uid=? AND target=p.uid) AND EXISTS(SELECT 1 FROM world_follows WHERE target=? AND uid=p.uid)").bind(target,uid,uid,Date.now(),uid,uid).first();
}
export async function socialApi(db:Database,uid:string,body:Record<string,unknown>):Promise<Response|null>{
 const op=body.op,now=Date.now();
 if(op==='search-people'){
  const q=str(body.query,32);if(q.length<2)return json({people:[]});
  const r=await db.prepare("SELECT p.uid,p.name,p.skin,p.hair,p.shirt,p.pants,p.bio FROM world_profiles p WHERE instr(lower(p.name),lower(?))>0 AND "+visible+" ORDER BY p.name LIMIT 30").bind(q,uid,uid,now).all();
  return json({people:r.results});
 }
 if(op==='preferences'){
  const p=await db.prepare('SELECT * FROM world_preferences WHERE uid=?').bind(uid).first();return json({preferences:p||{dm:1,notifications:1}});
 }
 if(op==='preferences-save'){
  await db.prepare('INSERT INTO world_preferences(uid,dm,notifications) VALUES(?,?,?) ON CONFLICT(uid) DO UPDATE SET dm=excluded.dm,notifications=excluded.notifications').bind(uid,body.dm===true?1:0,body.notifications===true?1:0).run();return json({ok:true});
 }
 if(op==='dm-inbox'){
  const rows=await db.prepare("SELECT p.uid,p.name,p.skin,p.hair,p.shirt,p.pants,(SELECT COUNT(*) FROM world_dm m WHERE m.sender=p.uid AND m.recipient=? AND m.read_at IS NULL) unread FROM world_profiles p WHERE p.uid<>? AND "+visible+" AND EXISTS(SELECT 1 FROM world_follows WHERE uid=? AND target=p.uid) AND EXISTS(SELECT 1 FROM world_follows WHERE target=? AND uid=p.uid) ORDER BY unread DESC,p.name LIMIT 50").bind(uid,uid,uid,uid,now,uid,uid).all();return json({people:rows.results});
 }
 if(op==='dm-thread'||op==='dm-send'){
  const target=uidOf(body.target);if(!target||target===uid)return err('Conta inválida.');
  const allowed=await dmAllowed(db,uid,target);if(!allowed)return err('Mensagens disponíveis apenas entre seguidores mútuos que aceitam mensagens.',403);
  if(op==='dm-send'){
   const message=str(body.text,300);if(!message)return err('Mensagem vazia.');
   const r=await db.prepare("INSERT INTO world_dm(sender,recipient,body,created) SELECT ?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM world_dm WHERE sender=? AND created>?) AND NOT EXISTS(SELECT 1 FROM world_blocks WHERE (uid=? AND target=?) OR (uid=? AND target=?)) AND COALESCE((SELECT dm FROM world_preferences WHERE uid=?),1)=1 AND EXISTS(SELECT 1 FROM world_follows WHERE uid=? AND target=?) AND EXISTS(SELECT 1 FROM world_follows WHERE uid=? AND target=?)").bind(uid,target,message,now,uid,now-2000,uid,target,target,uid,target,uid,target,target,uid).run();
   if(!r.meta.changes)return err('Mensagem não enviada. Confira a permissão e aguarde dois segundos.',429);
  }
  await db.prepare('UPDATE world_dm SET read_at=? WHERE sender=? AND recipient=? AND read_at IS NULL').bind(now,target,uid).run();
  const rows=await db.prepare('SELECT id,sender,body,created FROM world_dm WHERE (sender=? AND recipient=?) OR (sender=? AND recipient=?) ORDER BY id DESC LIMIT 50').bind(uid,target,target,uid).all();
  return json({messages:rows.results.reverse()});
 }
 if(op==='notifications'){
  const pref=await db.prepare('SELECT notifications FROM world_preferences WHERE uid=?').bind(uid).first<{notifications:number}>();if(pref?.notifications===0)return json({notifications:[],seen:now});
  const last=await db.prepare('SELECT seen FROM world_notifications_seen WHERE uid=?').bind(uid).first<{seen:number}>();
  const r=await db.prepare("SELECT p.uid,p.name,'comment' kind,c.created,c.body text FROM world_comments c JOIN world_posts w ON w.id=c.post JOIN world_profiles p ON p.uid=c.uid WHERE w.uid=? AND c.uid<>? AND "+visible+" UNION ALL SELECT p.uid,p.name,'message' kind,m.created,'Nova mensagem' text FROM world_dm m JOIN world_profiles p ON p.uid=m.sender WHERE m.recipient=? AND "+visible+" ORDER BY 4 DESC LIMIT 40").bind(uid,uid,uid,uid,now,uid,uid,uid,now).all();
  return json({notifications:r.results,seen:last?.seen||0});
 }
 if(op==='notifications-read'){await db.prepare('INSERT INTO world_notifications_seen(uid,seen) VALUES(?,?) ON CONFLICT(uid) DO UPDATE SET seen=excluded.seen').bind(uid,now).run();return json({ok:true});}
 if(op==='work-start'){
  const kind=str(body.kind,15);if(!['cafe','fishing','dance'].includes(kind))return err('Atividade inválida.');
  const day=new Date(now).toISOString().slice(0,10),h=await db.prepare('SELECT total FROM world_work_history WHERE uid=? AND kind=? AND day=?').bind(uid,kind,day).first<{total:number}>();
  if((h?.total||0)>=8)return err('Limite diário desta atividade alcançado.',429);
  const old=await db.prepare('SELECT started,finished FROM world_work WHERE uid=?').bind(uid).first<{started:number;finished:number}>();
  if(old&&now-old.started<15000)return err('Aguarde antes de iniciar outra atividade.',429);
  const token=crypto.randomUUID(),seq=Array.from(crypto.getRandomValues(new Uint8Array(kind==='cafe'?5:kind==='dance'?7:4)),v=>v%4);
  await db.prepare('INSERT INTO world_work(uid,kind,token,sequence,started,finished) VALUES(?,?,?,?,?,0) ON CONFLICT(uid) DO UPDATE SET kind=excluded.kind,token=excluded.token,sequence=excluded.sequence,started=excluded.started,finished=0').bind(uid,kind,token,JSON.stringify(seq),now).run();
  return json({token,sequence:seq,kind,minimum:3500,maximum:60000});
 }
 if(op==='work-finish'){
  const token=str(body.token,40),run=await db.prepare('SELECT * FROM world_work WHERE uid=? AND token=? AND finished=0').bind(uid,token).first<{kind:string;sequence:string;started:number}>();
  if(!run||now-run.started<3500||now-run.started>60000||!Array.isArray(body.sequence)||JSON.stringify(body.sequence)!==run.sequence)return err('Resultado inválido ou tempo encerrado.',409);
  const day=new Date(now).toISOString().slice(0,10),reward=run.kind==='dance'?35:run.kind==='cafe'?30:25,nonce=crypto.randomUUID();
  const r=await db.batch([
   db.prepare('UPDATE world_work SET finished=?,token=? WHERE uid=? AND token=? AND finished=0 AND COALESCE((SELECT total FROM world_work_history WHERE uid=? AND kind=? AND day=?),0)<8').bind(now,nonce,uid,token,uid,run.kind,day),
   db.prepare('UPDATE users SET coins=coins+?,purchase_nonce=? WHERE user_id=? AND EXISTS(SELECT 1 FROM world_work WHERE uid=? AND token=? AND finished=?)').bind(reward,nonce,uid,uid,nonce,now),
   db.prepare('INSERT INTO world_work_history(uid,kind,day,total) SELECT ?,?,?,1 WHERE EXISTS(SELECT 1 FROM users WHERE user_id=? AND purchase_nonce=?) ON CONFLICT(uid,kind,day) DO UPDATE SET total=total+1').bind(uid,run.kind,day,uid,nonce)
  ]);return r[0].meta.changes&&r[1].meta.changes?json({ok:true,reward}):err('Atividade já concluída.',409);
 }
 return null;
}
