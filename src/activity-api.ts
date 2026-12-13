import type {Env} from './types.ts';
import {serverDirectory} from './activity-server.ts';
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
export async function activityApi(req:Request,env:Env){
 const path=new URL(req.url).pathname;
 if(path==='/activity/config'&&req.method==='GET')return json({clientId:cfg(env).id});
 if(path==='/activity/live'){
  const protocols=(req.headers.get('sec-websocket-protocol')||'').split(',').map(x=>x.trim());
  const uid=await identity(new Request(req.url,{headers:{authorization:'Bearer '+(protocols[1]||'')}}),env);
  return uid?json({error:'Esta função foi desativada na Activity.'},410):json({error:'Sessão inválida.'},401);
 }
 if(req.method!=='POST')return json({error:'Método inválido.'},405);
 if(!req.headers.get('content-type')?.includes('application/json'))return json({error:'Formato inválido.'},415);
 if(Number(req.headers.get('content-length')??0)>8192)return json({error:'Pedido muito grande.'},413);
 const raw=await req.text();if(raw.length>8192)return json({error:'Pedido muito grande.'},413);
 let body:any;try{body=JSON.parse(raw);}catch{return json({error:'JSON inválido.'},400);}
 if(!body||typeof body!=='object'||Array.isArray(body))return json({error:'Pedido inválido.'},400);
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
 if(path==='/activity/server')return serverDirectory(env,uid,body);
 return json({error:'Esta função não faz mais parte da Activity.'},410);
}
