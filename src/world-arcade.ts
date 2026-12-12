import type {Database} from './types.ts';
const schema=[
 "CREATE TABLE IF NOT EXISTS world_arcade (uid TEXT PRIMARY KEY,token TEXT NOT NULL,kind TEXT NOT NULL,plan TEXT NOT NULL,started INTEGER NOT NULL,finished TEXT)",
 "CREATE TABLE IF NOT EXISTS world_arcade_daily (uid TEXT NOT NULL,day TEXT NOT NULL,kind TEXT NOT NULL,count INTEGER NOT NULL DEFAULT 0,best INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(uid,day,kind))",
 "CREATE TABLE IF NOT EXISTS world_business (uid TEXT PRIMARY KEY,name TEXT NOT NULL,kind TEXT NOT NULL,level INTEGER NOT NULL DEFAULT 1,created INTEGER NOT NULL,earnings INTEGER NOT NULL DEFAULT 0)"
];
const ready=new WeakMap<Database,Promise<unknown>>();
async function init(db:Database){let p=ready.get(db);if(!p){p=db.batch(schema.map(s=>db.prepare(s))).catch(e=>{ready.delete(db);throw e});ready.set(db,p)}await p}
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const err=(s:string,status=400)=>json({error:s},status);
const str=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
type Step={at:number;key:number};
type Kind='fishing'|'race'|'football'|'dance';
const rules:Record<Kind,{count:number;interval:number;window:number;reward:number}>={
 fishing:{count:4,interval:1800,window:450,reward:32},
 race:{count:7,interval:1250,window:400,reward:40},
 football:{count:5,interval:1750,window:420,reward:38},
 dance:{count:8,interval:950,window:300,reward:42}
};
export async function arcadeApi(db:Database,uid:string,body:Record<string,unknown>):Promise<Response|null>{
 const op=body.op;if(typeof op!=='string'||(!op.startsWith('arcade-')&&!op.startsWith('business-')))return null;
 await init(db);const now=Date.now(),day=new Date(now).toISOString().slice(0,10);
 if(op==='business-state'){
  const [own,top]=await Promise.all([db.prepare('SELECT * FROM world_business WHERE uid=?').bind(uid).first(),db.prepare('SELECT name,kind,level,earnings FROM world_business ORDER BY earnings DESC LIMIT 15').all()]);
  return json({own,top:top.results});
 }
 if(op==='business-create'){
  const name=str(body.name,30),kind=str(body.kind,15);if(!name||!['fishing','race','football','dance'].includes(kind))return err('Empresa inválida.');
  const nonce=crypto.randomUUID(),r=await db.batch([
   db.prepare('UPDATE users SET coins=coins-600,purchase_nonce=? WHERE user_id=? AND coins>=600 AND NOT EXISTS(SELECT 1 FROM world_business WHERE uid=?)').bind(nonce,uid,uid),
   db.prepare('INSERT INTO world_business(uid,name,kind,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM users WHERE user_id=? AND purchase_nonce=?)').bind(uid,name,kind,now,uid,nonce)
  ]);return r[1].meta.changes?json({ok:true}):err('Necessário 600 coins e nenhuma empresa existente.',409);
 }
 if(op==='business-upgrade'){
  const own=await db.prepare('SELECT level FROM world_business WHERE uid=?').bind(uid).first<{level:number}>();if(!own||own.level>=5)return err('Nível máximo ou empresa inexistente.');
  const nonce=crypto.randomUUID(),cost=own.level*300,r=await db.batch([
   db.prepare('UPDATE users SET coins=coins-?,purchase_nonce=? WHERE user_id=? AND coins>=? AND EXISTS(SELECT 1 FROM world_business WHERE uid=? AND level=?)').bind(cost,nonce,uid,cost,uid,own.level),
   db.prepare('UPDATE world_business SET level=level+1 WHERE uid=? AND level=? AND EXISTS(SELECT 1 FROM users WHERE user_id=? AND purchase_nonce=?)').bind(uid,own.level,uid,nonce)
  ]);return r[1].meta.changes?json({ok:true}):err('Saldo insuficiente ou nível alterado.',409);
 }
 if(op==='business-rename'){
  const name=str(body.name,30);if(!name)return err('Nome inválido.');await db.prepare('UPDATE world_business SET name=? WHERE uid=?').bind(name,uid).run();return json({ok:true});
 }
 if(op==='arcade-start'){
  const kind=str(body.kind,15) as Kind;if(!Object.hasOwn(rules,kind))return err('Jogo inválido.');const rule=rules[kind];
  const daily=await db.prepare('SELECT count FROM world_arcade_daily WHERE uid=? AND day=? AND kind=?').bind(uid,day,kind).first<{count:number}>();
  if((daily?.count||0)>=5)return err('Limite diário de recompensas alcançado.',429);
  const token=crypto.randomUUID(),random=crypto.getRandomValues(new Uint8Array(rule.count*2));
  const plan=Array.from({length:rule.count},(_,i)=>({at:2500+i*rule.interval+(kind==='fishing'?random[i*2]%350:0),key:random[i*2+1]%(kind==='dance'?4:kind==='fishing'?1:3)}));
  const result=await db.prepare('INSERT INTO world_arcade(uid,token,kind,plan,started,finished) VALUES(?,?,?,?,?,NULL) ON CONFLICT(uid) DO UPDATE SET token=excluded.token,kind=excluded.kind,plan=excluded.plan,started=excluded.started,finished=NULL WHERE world_arcade.started<=?').bind(uid,token,kind,JSON.stringify(plan),now,now-15000).run();
  if(!result.meta.changes)return err('Aguarde 15 segundos entre rodadas.',429);
  return json({token,kind,plan,window:rule.window,duration:plan[plan.length-1].at+rule.window+600});
 }
 if(op==='arcade-finish'){
  const token=str(body.token,40),run=await db.prepare('SELECT * FROM world_arcade WHERE uid=? AND token=? AND finished IS NULL').bind(uid,token).first<{kind:Kind;plan:string;started:number}>();
  if(!run||!Array.isArray(body.hits)||body.hits.length>12||!Object.hasOwn(rules,run.kind))return err('Rodada indisponível.',409);
  const plan=JSON.parse(run.plan) as Step[],rule=rules[run.kind],duration=plan[plan.length-1].at+rule.window+600,elapsed=now-run.started;
  if(elapsed<duration-1000||elapsed>duration+25000)return err('Tempo da rodada inválido.',409);
  const used=new Set<number>();let score=0,last=-1;
  for(const hit of body.hits){if(!hit||typeof hit!=='object')return err('Jogada inválida.');const h=hit as Record<string,unknown>;if(!Number.isInteger(h.at)||!Number.isInteger(h.key))return err('Jogada inválida.');const at=Number(h.at),key=Number(h.key);if(at<0||at>duration||at<last)return err('Jogada inválida.');last=at;const i=plan.findIndex((p,i)=>!used.has(i)&&p.key===key&&Math.abs(p.at-at)<=rule.window);if(i>=0){used.add(i);score++}}
  const reward=score>=Math.ceil(rule.count*.6)?Math.floor(rule.reward*score/rule.count):0;
  const own=await db.prepare('SELECT level,kind FROM world_business WHERE uid=?').bind(uid).first<{level:number;kind:string}>();
  const bonus=own?.kind===run.kind?Math.floor(reward*own.level*.05):0,nonce=crypto.randomUUID();
  const r=await db.batch([
   db.prepare('UPDATE world_arcade SET finished=? WHERE uid=? AND token=? AND finished IS NULL AND COALESCE((SELECT count FROM world_arcade_daily WHERE uid=? AND day=? AND kind=?),0)<5').bind(nonce,uid,token,uid,day,run.kind),
   db.prepare('UPDATE users SET coins=coins+? WHERE user_id=? AND EXISTS(SELECT 1 FROM world_arcade WHERE uid=? AND token=? AND finished=?)').bind(reward+bonus,uid,uid,token,nonce),
   db.prepare('INSERT INTO world_arcade_daily(uid,day,kind,count,best) SELECT ?,?,?,1,? WHERE EXISTS(SELECT 1 FROM world_arcade WHERE uid=? AND token=? AND finished=?) ON CONFLICT(uid,day,kind) DO UPDATE SET count=count+1,best=MAX(best,excluded.best)').bind(uid,day,run.kind,score,uid,token,nonce),
   db.prepare('UPDATE world_business SET earnings=earnings+? WHERE uid=? AND kind=? AND EXISTS(SELECT 1 FROM world_arcade WHERE uid=? AND token=? AND finished=?)').bind(bonus,uid,run.kind,uid,token,nonce)
  ]);return r[0].meta.changes?json({score,max:rule.count,reward,bonus}):err('Rodada já encerrada.',409);
 }
 if(op==='arcade-rank'){
  const kind=str(body.kind,15);const r=await db.prepare('SELECT p.name,MAX(a.best) score FROM world_arcade_daily a JOIN world_profiles p ON p.uid=a.uid WHERE a.kind=? AND a.day=? GROUP BY a.uid,p.name ORDER BY score DESC,p.name LIMIT 20').bind(kind,day).all();return json({ranking:r.results});
 }
 return null;
}
