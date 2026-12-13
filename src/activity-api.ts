import {worldApi} from './world-api.ts';
import type {Env} from './types.ts';
import {account,start,daily,collectionPage,lineup,leaderboard,openPack,claim,autoLineup,marketPage,buyCard} from './storage.ts';
import {getTheme,setTheme,stock,mint,figures,figureCount,listed,listFigure,cancelFigure,buyFigure} from './os-store.ts';
import {getPlayer} from './catalog.ts';
import {PACKS,drawEdition,editionArtUrl,type PackType} from './packs.ts';
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json','cache-control':'no-store','x-content-type-options':'nosniff'}});
const cfg=(env:Env)=>({id:env.DISCORD_APPLICATION_ID||env.RPC_CLIENT_ID||'',secret:env.ACTIVITY_CLIENT_SECRET||((!env.RPC_CLIENT_ID||env.RPC_CLIENT_ID===env.DISCORD_APPLICATION_ID)?env.RPC_CLIENT_SECRET:'')||''});
const enc=new TextEncoder();
async function sign(secret:string,value:string){
 const key=await crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign']);
 return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(value))),b=>b.toString(16).padStart(2,'0')).join('');
}
async function session(env:Env,uid:string){
 const body=uid+'.'+(Date.now()+3600000)+'.'+crypto.randomUUID();
 return body+'.'+await sign(cfg(env).secret,'gamestancy-activity-v1:'+body);
}
async function identity(req:Request,env:Env){
 const token=req.headers.get('authorization')?.replace(/^Bearer /,'')??'';
 if(!/^\d{15,22}\.\d{13}\.[a-f0-9-]{36}\.[a-f0-9]{64}$/.test(token)||!cfg(env).secret)return null;
 const [uid,expires,nonce,sig]=token.split('.');
 if(Number(expires)<Date.now()||Number(expires)>Date.now()+3600000)return null;
 const expected=await sign(cfg(env).secret,'gamestancy-activity-v1:'+uid+'.'+expires+'.'+nonce);
 let diff=0;for(let i=0;i<64;i++)diff|=expected.charCodeAt(i)^sig.charCodeAt(i);
 return diff===0?uid:null;
}
const cardData=(r:{player_key:string;edition:string;tier:string})=>({ ...r,player:getPlayer(r.player_key),art:editionArtUrl(r.player_key,r.edition)});
const cleanFigure=<T extends {mint_id:string}>(r:T)=>{const {mint_id,...safe}=r;return safe;};
export async function activityApi(req:Request,env:Env){
 const path=new URL(req.url).pathname;
 if(path==='/activity/config'&&req.method==='GET')return json({clientId:cfg(env).id});
 if(path==='/activity/card-art'&&req.method==='GET'){
  const src=new URL(req.url).searchParams.get('src')||'';
  let image:URL;try{image=new URL(src);}catch{return json({error:'Arte inválida.'},400);}
  if(image.origin!=='https://raw.githubusercontent.com'||image.username||image.password||!/^\/c9bleblestro\/futstancy\/main\/assets\/editions\/[a-z0-9_-]+\/[a-z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(image.pathname))return json({error:'Arte inválida.'},400);
  const version=image.searchParams.get('v');image.search='';if(version&&/^[a-zA-Z0-9_-]{1,64}$/.test(version))image.searchParams.set('v',version);
  const response=await fetch(image.toString(),{redirect:'error',signal:AbortSignal.timeout(10000)});
  const type=response.headers.get('content-type')||'';
  if(!response.ok||!/^image\/(jpeg|png|webp)(;|$)/i.test(type))return json({error:'Arte indisponível.'},404);
  return new Response(response.body,{headers:{'content-type':type,'cache-control':'public, max-age=86400','x-content-type-options':'nosniff'}});
 }
 if(path==='/activity/live'&&req.method==='GET'){
  const protocols=(req.headers.get('sec-websocket-protocol')||'').split(',').map(x=>x.trim());
  if(!env.WORLD_LIVE||protocols[0]!=='gw-v1'||protocols.length!==2)return json({error:'Conexão indisponível.'},503);
  const uid=await identity(new Request(req.url,{headers:{authorization:'Bearer '+protocols[1]}}),env);if(!uid)return json({error:'Sessão inválida.'},401);
  const room=new URL(req.url).searchParams.get('room')||'';
  if(room==='notifications'){
   const access=await worldApi(env.DB,uid,{op:'preferences'},env.WORLD_STAFF_IDS);if(!access.ok)return access;
   return env.WORLD_LIVE.get(env.WORLD_LIVE.idFromName('notify:'+uid)).fetch(new Request('https://world.internal/connect',{headers:{upgrade:'websocket','sec-websocket-protocol':'gw-v1','x-world-session-expires':protocols[1].split('.')[1]}}));
  }
  if(!/^(plaza|cafe|club|mall|garden|home:\d{15,22})$/.test(room))return json({error:'Sala inválida.'},400);
  const access=await worldApi(env.DB,uid,{op:'sync',room},env.WORLD_STAFF_IDS);if(!access.ok)return access;
  return env.WORLD_LIVE.get(env.WORLD_LIVE.idFromName(room)).fetch(new Request('https://world.internal/connect',{headers:{upgrade:'websocket','sec-websocket-protocol':'gw-v1','x-world-session-expires':protocols[1].split('.')[1]}}));
 }
 if(req.method!=='POST')return json({error:'Método inválido.'},405);
 if(!req.headers.get('content-type')?.includes('application/json'))return json({error:'Formato inválido.'},415);
 const limit=path==='/activity/world'?52000:8192;
 if(Number(req.headers.get('content-length')??0)>limit)return json({error:'Pedido muito grande.'},413);
 const raw=await req.text();if(raw.length>limit)return json({error:'Pedido muito grande.'},413);
 let body:any;try{body=JSON.parse(raw);}catch{return json({error:'JSON inválido.'},400);}
 if(!body||typeof body!=='object')return json({error:'Pedido inválido.'},400);
 if(path==='/activity/token'){
  const {id,secret}=cfg(env);
  if(!id||!secret)return json({error:'Autenticação da Activity ainda não configurada.'},503);
  if(typeof body.code!=='string'||body.code.length>512||!body.code)return json({error:'Código inválido.'},400);
  const response=await fetch('https://discord.com/api/v10/oauth2/token',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({client_id:id,client_secret:secret,grant_type:'authorization_code',code:body.code}),signal:AbortSignal.timeout(10000)});
  if(!response.ok)return json({error:'Discord recusou a autorização. Reabra a Activity.'},401);
  const token=await response.json() as {access_token?:string};
  if(!token.access_token)return json({error:'Token indisponível.'},401);
  const profile=await fetch('https://discord.com/api/v10/users/@me',{headers:{authorization:'Bearer '+token.access_token},signal:AbortSignal.timeout(10000)});
  if(!profile.ok)return json({error:'Identidade indisponível.'},401);
  const user=await profile.json() as {id:string;username:string;global_name?:string;avatar?:string};
  if(!/^\d{15,22}$/.test(user.id))return json({error:'Identidade inválida.'},401);
  return json({access_token:token.access_token,session:await session(env,user.id),user:{id:user.id,name:user.global_name||user.username}});
 }
 const uid=await identity(req,env);if(!uid)return json({error:'Sessão expirada. Reabra a Activity.'},401);
 const db=env.DB;
 if(path==='/activity/world'){
  const result=await worldApi(db,uid,body,env.WORLD_STAFF_IDS);
  if(result.ok&&env.WORLD_LIVE&&(['join','move','chat','interact'].includes(body.op)||(body.op==='sync'&&typeof body.emote==='string'))&&typeof body.room==='string'){
   try{await env.WORLD_LIVE.get(env.WORLD_LIVE.idFromName(body.room)).fetch(new Request('https://world.internal/signal',{method:'POST'}))}catch{/* polling fallback */}
  }
  if(result.ok&&env.WORLD_LIVE&&['dm-send','comment'].includes(body.op)){
   try{
    const target=body.op==='dm-send'&&typeof body.target==='string'?body.target:body.op==='comment'&&Number.isInteger(body.post)?(await db.prepare('SELECT uid FROM world_posts WHERE id=?').bind(body.post).first<{uid:string}>())?.uid:null;
    if(target&&target!==uid)await env.WORLD_LIVE.get(env.WORLD_LIVE.idFromName('notify:'+target)).fetch(new Request('https://world.internal/signal',{method:'POST'}));
   }catch{/* notifications remain available on demand */}
  }
  return result;
 }
 const page=Number.isInteger(body.page)?Math.max(0,Math.min(100,body.page)):0;
 if(path==='/activity/state'){
  const me=await account(db,uid),theme=await getTheme(db,uid);
  if(!me)return json({me:null,theme});
  const [drops,inventory,market,cards,team,top,amount,footballMarket]=await Promise.all([stock(db),figures(db,uid,page),listed(db,page),collectionPage(db,uid,page),lineup(db,uid),leaderboard(db),figureCount(db,uid),marketPage(db)]);
  return json({me,theme,drops,inventory:inventory.map(cleanFigure),market:market.map(cleanFigure),cards:{...cards,cards:cards.cards.map(cardData)},team:team.map(cardData),top:top.map(x=>({id:x.user_id,wins:x.wins,draws:x.draws,losses:x.losses})),amount,packs:PACKS,footballMarket:footballMarket.map(cardData)});
 }
 if(path!=='/activity/action')return json({error:'Rota inválida.'},404);
 if(body.op==='start'){await start(db,uid);return json({ok:true});}
 if(!await account(db,uid))return json({error:'Crie seu clube primeiro.'},409);
 let ok=false;
 switch(body.op){
 case 'daily':ok=(await daily(db,uid)).ok;break;
 case 'theme':if(typeof body.theme==='string')ok=await setTheme(db,uid,body.theme);break;
 case 'mint':if(typeof body.edition==='string'&&typeof body.request==='string'&&/^[a-f0-9-]{36}$/.test(body.request))ok=await mint(db,uid,body.edition,uid+':'+body.request);break;
 case 'list':if(typeof body.id==='string')ok=await listFigure(db,uid,body.id,body.price);break;
 case 'cancel':if(typeof body.id==='string')ok=await cancelFigure(db,uid,body.id);break;
 case 'buy':if(typeof body.id==='string'&&typeof body.listing==='string')ok=await buyFigure(db,uid,body.id,body.listing);break;
 case 'pack':if(typeof body.pack==='string'&&Object.hasOwn(PACKS,body.pack))ok=(await openPack(db,uid,body.pack as PackType)).ok;break;
 case 'claim':{const d=drawEdition('misto');ok=(await claim(db,uid,d.player,d.edition)).ok;break;}
 case 'auto':ok=await autoLineup(db,uid);break;
 case 'football-buy':if(typeof body.id==='string')ok=(await buyCard(db,uid,body.id)).ok;break;
 }
 return ok?json({ok:true}):json({error:'Operação indisponível: confira saldo, estoque ou tempo de espera.'},409);
}
