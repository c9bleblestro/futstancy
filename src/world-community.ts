import type {Database} from './types.ts';
const schema=[
 "CREATE TABLE IF NOT EXISTS world_event_checkin (event TEXT NOT NULL,uid TEXT NOT NULL,created INTEGER NOT NULL,PRIMARY KEY(event,uid))",
 "CREATE TABLE IF NOT EXISTS world_equipped_design (uid TEXT PRIMARY KEY,design TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS world_events (id TEXT PRIMARY KEY,title TEXT NOT NULL,description TEXT NOT NULL,room TEXT NOT NULL,starts INTEGER NOT NULL,created INTEGER NOT NULL,owner TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'active')",
 "CREATE TABLE IF NOT EXISTS world_event_rsvp (event TEXT NOT NULL,uid TEXT NOT NULL,PRIMARY KEY(event,uid))",
 "CREATE TABLE IF NOT EXISTS world_report_reviews (report INTEGER PRIMARY KEY,reviewer TEXT NOT NULL,decision TEXT NOT NULL,created INTEGER NOT NULL)",
 "CREATE TABLE IF NOT EXISTS world_suspensions (uid TEXT PRIMARY KEY,expires INTEGER NOT NULL,reason TEXT NOT NULL,reviewer TEXT NOT NULL)",
 "CREATE TABLE IF NOT EXISTS world_brands (uid TEXT PRIMARY KEY,name TEXT NOT NULL,description TEXT NOT NULL,created INTEGER NOT NULL)",
 "CREATE TABLE IF NOT EXISTS world_designs (id TEXT PRIMARY KEY,uid TEXT NOT NULL,name TEXT NOT NULL,base TEXT NOT NULL,color INTEGER NOT NULL,pattern INTEGER NOT NULL,price INTEGER NOT NULL,status TEXT NOT NULL DEFAULT 'pending',created INTEGER NOT NULL)",
 "CREATE TABLE IF NOT EXISTS world_design_owned (uid TEXT NOT NULL,design TEXT NOT NULL,PRIMARY KEY(uid,design))",
 "CREATE TABLE IF NOT EXISTS world_design_sales (id TEXT PRIMARY KEY,buyer TEXT NOT NULL,design TEXT NOT NULL,created INTEGER NOT NULL)",
 "CREATE TABLE IF NOT EXISTS world_pet (uid TEXT PRIMARY KEY,kind TEXT NOT NULL,name TEXT NOT NULL,adopted INTEGER NOT NULL,care INTEGER NOT NULL DEFAULT 0,last_care INTEGER NOT NULL DEFAULT 0,visible INTEGER NOT NULL DEFAULT 1)",
 "CREATE INDEX IF NOT EXISTS world_events_start ON world_events(status,starts)",
 "CREATE INDEX IF NOT EXISTS world_designs_status ON world_designs(status,created)"
];
const ready=new WeakMap<Database,Promise<unknown>>();
export async function communityInit(db:Database){let p=ready.get(db);if(!p){p=db.batch(schema.map(s=>db.prepare(s))).catch(e=>{ready.delete(db);throw e;});ready.set(db,p);}await p;}
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const err=(s:string,status=400)=>json({error:s},status);
const str=(v:unknown,n:number)=>typeof v==='string'?v.trim().slice(0,n):'';
const id=(v:unknown)=>str(v,40);
const integer=(v:unknown,a:number,b:number)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=a&&v<=b?v:null;
const uidOf=(v:unknown)=>typeof v==='string'&&/^\d{15,22}$/.test(v)?v:'';
const roomNames=['plaza','cafe','club','mall','garden'];
const allowed=(uid:string,list:string|undefined)=>!!list?.split(/[\s,]+/).includes(uid);
export async function communityGate(db:Database,uid:string,op:unknown,staffIds?:string){
 await communityInit(db);
 const staff=allowed(uid,staffIds);
 if(!staff){const banned=await db.prepare('SELECT expires FROM world_suspensions WHERE uid=? AND expires>?').bind(uid,Date.now()).first();if(banned)return {staff:false,denied:err('Acesso ao mundo temporariamente suspenso.',403)};}
 if(typeof op==='string'&&op.startsWith('staff-')&&!staff)return {staff:false,denied:err('Sem permissão de moderação.',403)};
 return {staff,denied:null};
}
export async function communityApi(db:Database,uid:string,body:Record<string,unknown>,staff:boolean):Promise<Response|null>{
 const now=Date.now(),op=body.op;
 if(op==='community'){
  const [pet,brand,designs,owned]=await Promise.all([
   db.prepare('SELECT * FROM world_pet WHERE uid=?').bind(uid).first(),
   db.prepare('SELECT * FROM world_brands WHERE uid=?').bind(uid).first(),
   db.prepare('SELECT * FROM world_designs WHERE uid=? ORDER BY created DESC LIMIT 30').bind(uid).all(),
   db.prepare('SELECT d.* FROM world_design_owned o JOIN world_designs d ON d.id=o.design WHERE o.uid=? ORDER BY d.created DESC LIMIT 50').bind(uid).all()
  ]);return json({pet,brand,designs:designs.results,owned:owned.results,staff});
 }
 if(op==='pet-adopt'){
  const kind=str(body.kind,15),name=str(body.name,20);if(!['cat','dog','rabbit'].includes(kind)||!name)return err('Escolha um nome e uma espécie.');
  const nonce=crypto.randomUUID(),r=await db.batch([
   db.prepare('UPDATE users SET coins=coins-250,purchase_nonce=? WHERE user_id=? AND coins>=250 AND NOT EXISTS(SELECT 1 FROM world_pet WHERE uid=?)').bind(nonce,uid,uid),
   db.prepare('INSERT INTO world_pet(uid,kind,name,adopted) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM users WHERE user_id=? AND purchase_nonce=?)').bind(uid,kind,name,now,uid,nonce)
  ]);return r[1].meta.changes?json({ok:true}):err('Você já tem um pet ou precisa de 250 coins.',409);
 }
 if(op==='pet-care'){
  const r=await db.prepare('UPDATE world_pet SET care=care+1,last_care=? WHERE uid=? AND last_care<=?').bind(now,uid,now-3600000).run();return r.meta.changes?json({ok:true}):err('Seu pet já recebeu carinho nesta hora.',409);
 }
 if(op==='pet-visible'){await db.prepare('UPDATE world_pet SET visible=? WHERE uid=?').bind(body.on===true?1:0,uid).run();return json({ok:true});}
 if(op==='events'){
  const rows=await db.prepare("SELECT e.*,(SELECT COUNT(*) FROM world_event_rsvp r WHERE r.event=e.id) attendees,(SELECT COUNT(*) FROM world_event_checkin c WHERE c.event=e.id) checked_in,EXISTS(SELECT 1 FROM world_event_checkin c WHERE c.event=e.id AND c.uid=?) checked,EXISTS(SELECT 1 FROM world_event_rsvp r WHERE r.event=e.id AND r.uid=?) joined FROM world_events e WHERE status='active' AND starts>? ORDER BY starts LIMIT 40").bind(uid,uid,now-7200000).all();return json({events:rows.results});
 }
 if(op==='event-checkin'){
  const event=id(body.id);const r=await db.prepare("INSERT OR IGNORE INTO world_event_checkin(event,uid,created) SELECT e.id,?,? FROM world_events e JOIN world_presence p ON p.uid=? AND p.room=e.room AND p.seen>? WHERE e.id=? AND e.status='active' AND e.starts<=? AND e.starts>? AND EXISTS(SELECT 1 FROM world_event_rsvp r WHERE r.event=e.id AND r.uid=?)").bind(uid,now,uid,now-30000,event,now,now-7200000,uid).run();
  return r.meta.changes?json({ok:true}):err('Inscreva-se e entre na sala durante o evento. Check-in único.',409);
 }
 if(op==='event-rsvp'){
  const event=id(body.id);if(body.on===false)await db.prepare('DELETE FROM world_event_rsvp WHERE event=? AND uid=?').bind(event,uid).run();
  else {const r=await db.prepare("INSERT OR IGNORE INTO world_event_rsvp(event,uid) SELECT ?,? WHERE EXISTS(SELECT 1 FROM world_events WHERE id=? AND status='active' AND starts>?)").bind(event,uid,event,now-7200000).run();if(!r.meta.changes)return err('Evento indisponível ou inscrição já existente.',409);}
  return json({ok:true});
 }
 if(op==='brand-save'){
  const name=str(body.name,28),description=str(body.description,150);if(!name)return err('Informe o nome da marca.');
  await db.prepare('INSERT INTO world_brands(uid,name,description,created) VALUES(?,?,?,?) ON CONFLICT(uid) DO UPDATE SET name=excluded.name,description=excluded.description').bind(uid,name,description,now).run();return json({ok:true});
 }
 if(op==='design-submit'){
  const name=str(body.name,36),base=str(body.base,15),color=integer(body.color,0,7),pattern=integer(body.pattern,0,3),price=integer(body.price,50,2000);
  if(!name||!['tee','hoodie','varsity'].includes(base)||color===null||pattern===null||price===null)return err('Design ou preço inválido.');
  const r=await db.prepare("INSERT INTO world_designs(id,uid,name,base,color,pattern,price,created) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM world_brands WHERE uid=?) AND (SELECT COUNT(*) FROM world_designs WHERE uid=? AND status IN ('pending','approved'))<30 AND NOT EXISTS(SELECT 1 FROM world_designs WHERE uid=? AND created>?)").bind(crypto.randomUUID(),uid,name,base,color,pattern,price,now,uid,uid,uid,now-30000).run();return r.meta.changes?json({ok:true}):err('Crie sua marca ou aguarde antes de enviar outro design.',409);
 }
 if(op==='design-catalog'){
  const rows=await db.prepare("SELECT d.*,b.name brand,EXISTS(SELECT 1 FROM world_design_owned o WHERE o.uid=? AND o.design=d.id) owned FROM world_designs d JOIN world_brands b ON b.uid=d.uid WHERE d.status='approved' AND NOT EXISTS(SELECT 1 FROM world_blocks x WHERE (x.uid=? AND x.target=d.uid) OR (x.target=? AND x.uid=d.uid)) ORDER BY d.created DESC LIMIT 60").bind(uid,uid,uid).all();return json({designs:rows.results});
 }
 if(op==='design-equip'){
  const design=id(body.id);
  if(!design){await db.prepare('DELETE FROM world_equipped_design WHERE uid=?').bind(uid).run();return json({ok:true});}
  const r=await db.prepare("INSERT INTO world_equipped_design(uid,design) SELECT ?,d.id FROM world_designs d WHERE d.id=? AND d.status='approved' AND (d.uid=? OR EXISTS(SELECT 1 FROM world_design_owned o WHERE o.uid=? AND o.design=d.id)) ON CONFLICT(uid) DO UPDATE SET design=excluded.design").bind(uid,design,uid,uid).run();
  return r.meta.changes?json({ok:true}):err('Você ainda não possui esse design.',403);
 }
 if(op==='design-buy'){
  const design=id(body.id),nonce=crypto.randomUUID();
  const r=await db.batch([
   db.prepare("UPDATE users SET coins=coins-(SELECT price FROM world_designs WHERE id=?),purchase_nonce=? WHERE user_id=? AND EXISTS(SELECT 1 FROM world_designs d WHERE d.id=? AND d.status='approved' AND d.uid<>? AND coins>=d.price AND NOT EXISTS(SELECT 1 FROM world_blocks b WHERE (b.uid=? AND b.target=d.uid) OR (b.target=? AND b.uid=d.uid))) AND NOT EXISTS(SELECT 1 FROM world_design_owned WHERE uid=? AND design=?)").bind(design,nonce,uid,design,uid,uid,uid,uid,design),
   db.prepare('INSERT INTO world_design_owned(uid,design) SELECT ?,? WHERE EXISTS(SELECT 1 FROM users WHERE user_id=? AND purchase_nonce=?)').bind(uid,design,uid,nonce),
   db.prepare('UPDATE users SET coins=coins+(SELECT CAST(price*0.9 AS INTEGER) FROM world_designs WHERE id=?) WHERE user_id=(SELECT uid FROM world_designs WHERE id=?) AND EXISTS(SELECT 1 FROM users WHERE user_id=? AND purchase_nonce=?)').bind(design,design,uid,nonce),
   db.prepare('INSERT INTO world_design_sales(id,buyer,design,created) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM users WHERE user_id=? AND purchase_nonce=?)').bind(nonce,uid,design,now,uid,nonce)
  ]);return r[1].meta.changes?json({ok:true}):err('Item indisponível, já adquirido ou saldo insuficiente.',409);
 }
 if(op==='staff-queue'&&staff){
  const [reports,designs]=await Promise.all([
   db.prepare('SELECT r.*,p.name target_name FROM world_reports r LEFT JOIN world_profiles p ON p.uid=r.target WHERE NOT EXISTS(SELECT 1 FROM world_report_reviews v WHERE v.report=r.id) ORDER BY r.created DESC LIMIT 50').all(),
   db.prepare("SELECT d.*,b.name brand FROM world_designs d JOIN world_brands b ON b.uid=d.uid WHERE d.status='pending' ORDER BY d.created LIMIT 50").all()
  ]);return json({reports:reports.results,designs:designs.results});
 }
 if(op==='staff-review'&&staff){
  const report=integer(body.id,1,2147483647),decision=str(body.decision,16);if(report===null||!['dismiss','suspend'].includes(decision))return err('Decisão inválida.');
  const r=await db.prepare('SELECT target FROM world_reports WHERE id=?').bind(report).first<{target:string}>();if(!r)return err('Denúncia inexistente.',404);
  if(decision==='suspend'&&r.target===uid)return err('Não é possível suspender a própria conta.');
  const result=await db.batch([db.prepare('INSERT OR IGNORE INTO world_report_reviews(report,reviewer,decision,created) VALUES(?,?,?,?)').bind(report,uid,decision,now),...(decision==='suspend'?[db.prepare('INSERT INTO world_suspensions(uid,expires,reason,reviewer) SELECT ?,?,?,? WHERE EXISTS(SELECT 1 FROM world_report_reviews WHERE report=? AND reviewer=? AND created=? AND decision=?) ON CONFLICT(uid) DO UPDATE SET expires=excluded.expires,reason=excluded.reason,reviewer=excluded.reviewer').bind(r.target,now+86400000,'Denúncia revisada',uid,report,uid,now,decision),db.prepare('DELETE FROM world_presence WHERE uid=? AND EXISTS(SELECT 1 FROM world_report_reviews WHERE report=? AND reviewer=? AND created=? AND decision=?)').bind(r.target,report,uid,now,decision)]:[])]);
  return result[0].meta.changes?json({ok:true}):err('Denúncia já revisada.',409);
 }
 if(op==='staff-design'&&staff){
  const status=body.on===true?'approved':'rejected';const r=await db.prepare("UPDATE world_designs SET status=? WHERE id=? AND status='pending'").bind(status,id(body.id)).run();return r.meta.changes?json({ok:true}):err('Design já revisado.',409);
 }
 if(op==='staff-event'&&staff){
  const title=str(body.title,60),description=str(body.description,250),room=str(body.room,15),starts=integer(body.starts,now-60000,now+90*86400000);
  if(!title||!roomNames.includes(room)||starts===null)return err('Evento inválido.');
  await db.prepare('INSERT INTO world_events(id,title,description,room,starts,created,owner) VALUES(?,?,?,?,?,?,?)').bind(crypto.randomUUID(),title,description,room,starts,now,uid).run();return json({ok:true});
 }
 if(op==='staff-event-cancel'&&staff){await db.prepare("UPDATE world_events SET status='cancelled' WHERE id=?").bind(id(body.id)).run();return json({ok:true});}
 if(op==='staff-unsuspend'&&staff){const target=uidOf(body.target);if(!target)return err('Conta inválida.');await db.prepare('DELETE FROM world_suspensions WHERE uid=?').bind(target).run();return json({ok:true});}
 return null;
}
