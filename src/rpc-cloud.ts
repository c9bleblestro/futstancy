import { ownedAssetUrl, assetOrigin } from './rpc-assets.ts';
import type { Env } from './types.ts';
const API='https://discord.com/api/v10';
const enc=new TextEncoder(),dec=new TextDecoder();
const prefix='rpc_cloud:';
const scope='openid identify sdk.social_layer_presence';
const tmap:Record<string,number>={playing:0,streaming:1,listening:2,watching:3,competing:5};
export type RpcDraft={name:string;details:string;state:string;image:string;type:string;clock:boolean;smallImage?:string;largeText?:string;smallText?:string;largeUrl?:string;smallUrl?:string;detailsUrl?:string;stateUrl?:string;streamUrl?:string;display?:string;timer?:string;duration?:number;offset?:number;startAt?:number;button1?:string;button1Url?:string;button2?:string;button2Url?:string;partyCurrent?:number;partyMax?:number};
type Conf={id:string;secret:string;redirect:string;key:string;users:Set<string>;scope:string};
type Tokens={access:string;refresh:string;expires:number;session?:string;sessionExpires?:number};
type RecordData={sealed:string;active:boolean;next:number;started:number;error?:string;activity?:RpcDraft};
type State={uid:string;expires:number;verifier:string};
export type RpcStatus={available:boolean;connected:boolean;active:boolean;error?:string;scope?:string};
const b64=(b:Uint8Array)=>btoa(String.fromCharCode(...b)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const un64=(s:string)=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
const random=(n:number)=>b64(crypto.getRandomValues(new Uint8Array(n)));
async function hash(s:string){return b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))));}
function conf(env:Env):Conf|null{
  try{
    const id=env.RPC_CLIENT_ID||env.DISCORD_APPLICATION_ID||'';
    const secret=env.RPC_CLIENT_SECRET||'', key=env.RPC_ENCRYPTION_KEY||'';
    const redirect=new URL(env.RPC_REDIRECT_URI||'');
    const users=new Set((env.RPC_TEST_USERS||'').split(',').map(s=>s.trim()).filter(s=>/^\d{17,20}$/.test(s)));
    const requested=env.RPC_SCOPE==='activities.write'?'identify activities.write':scope;
    if(env.RPC_ENABLED!=='true'||!secret||!/^\d{17,20}$/.test(id)||un64(key).length!==32||redirect.protocol!=='https:'||redirect.pathname!=='/rpc/callback'||redirect.search||redirect.hash||redirect.username||redirect.password||!users.size||users.size>10)return null;
    return {id,secret,key,redirect:redirect.href,users,scope:requested};
  }catch{return null;}
}
async function get<T>(env:Env,key:string):Promise<T|null>{
  const r=await env.DB.prepare('SELECT value FROM bot_settings WHERE key=?').bind(key).first<{value:string}>();
  return r?JSON.parse(r.value) as T:null;
}
async function put(env:Env,key:string,value:unknown){
  await env.DB.prepare('INSERT INTO bot_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key,JSON.stringify(value)).run();
}
async function del(env:Env,key:string){await env.DB.prepare('DELETE FROM bot_settings WHERE key=?').bind(key).run();}
const account=(uid:string)=>prefix+'account:'+uid;
const pending=(uid:string)=>prefix+'pending:'+uid;
async function locked<T>(env:Env,uid:string,fn:()=>Promise<T>):Promise<T>{
  const key=prefix+'lock:'+uid, value=JSON.stringify({nonce:random(12),expires:Date.now()+90000});
  const r=await env.DB.prepare("INSERT INTO bot_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value WHERE CAST(json_extract(bot_settings.value,'$.expires') AS INTEGER) < ?").bind(key,value,Date.now()).run();
  if((r.meta.changes??0)!==1)throw Error('Outra operação em andamento. Atualize o painel e tente novamente.');
  try{return await fn();}finally{await env.DB.prepare('DELETE FROM bot_settings WHERE key=? AND value=?').bind(key,value).run();}
}
async function cryptoKey(c:Conf){return crypto.subtle.importKey('raw',un64(c.key),'AES-GCM',false,['encrypt','decrypt']);}
async function seal(c:Conf,uid:string,t:Tokens){
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(c.id+':'+uid)},await cryptoKey(c),enc.encode(JSON.stringify(t)));
  return b64(iv)+'.'+b64(new Uint8Array(data));
}
async function unseal(c:Conf,uid:string,s:string):Promise<Tokens>{
  const [iv,data]=s.split('.');
  return JSON.parse(dec.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(iv),additionalData:enc.encode(c.id+':'+uid)},await cryptoKey(c),un64(data)))) as Tokens;
}
class ApiError extends Error{
  status:number;
  retry:number;
  oauthCode:string;
  constructor(status:number,retry:number,oauthCode=''){super('Discord HTTP '+status);this.status=status;this.retry=retry;this.oauthCode=oauthCode;}
}
async function request<T>(path:string,init:RequestInit):Promise<T>{
  // Older Workers compatibility dates reject redirect:"error" before sending HTTP.
  // Manual mode is supported and never forwards the credentials to a redirect target.
  let r:Response;
  try{r=await fetch(API+path,{...init,redirect:'manual',signal:AbortSignal.timeout(15000)});}
  catch(e){
    const name=e instanceof Error?e.name:'';
    throw new ApiError(0,120,name==='TimeoutError'||name==='AbortError'?'timeout':'connection_error');
  }
  if(r.status>=300&&r.status<400)throw new ApiError(r.status,120,'unexpected_redirect');
  if(!r.ok){
    let oauthCode='';
    if(path==='/oauth2/token'){
      try{const body=await r.json() as {error?:string};if(['invalid_client','invalid_grant','invalid_request','invalid_scope','unauthorized_client','unsupported_grant_type'].includes(body.error??''))oauthCode=body.error!;}catch{}
    }
    throw new ApiError(r.status,Math.max(60,Number(r.headers.get('retry-after'))||60),oauthCode);
  }
  const body=await r.text();return (body?JSON.parse(body):null) as T;
}
type TokenResponse={access_token:string;refresh_token:string;expires_in:number;scope?:string};
function token(c:Conf,fields:Record<string,string>,path='/oauth2/token'){
  return request<TokenResponse>(path,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded',Authorization:'Basic '+btoa(c.id+':'+c.secret)},body:new URLSearchParams(fields)});
}
const bearer=(s:string)=>({Authorization:'Bearer '+s,'Content-Type':'application/json'});
function tokens(r:TokenResponse,old?:Tokens):Tokens{
  if(!r?.access_token||!(r.refresh_token||old?.refresh)||!Number.isFinite(r.expires_in))throw Error('Resposta OAuth incompleta.');
  return {...old,access:r.access_token,refresh:r.refresh_token||old!.refresh,expires:Date.now()+r.expires_in*1000};
}
async function fresh(env:Env,c:Conf,uid:string,row:RecordData){
  let t=await unseal(c,uid,row.sealed);
  if(t.expires<Date.now()+120000){
    t=tokens(await token(c,{grant_type:'refresh_token',refresh_token:t.refresh}),t);
    row.sealed=await seal(c,uid,t);await put(env,account(uid),row);
  }
  return t;
}
export async function rpcStatus(env:Env,uid:string):Promise<RpcStatus>{
  const c=conf(env);
  const row=await get<RecordData>(env,account(uid));
  return {available:!!c?.users.has(uid),connected:!!row,active:!!row?.active&&!row.error&&row.next+10*60000>Date.now(),error:row?.error,scope:c?.scope};
}
export async function oauthLink(env:Env,uid:string):Promise<string>{
  const c=conf(env);if(!c?.users.has(uid))throw Error('Beta não configurado para esta conta.');
  return locked(env,uid,async()=>{
    if(await get(env,account(uid)))throw Error('Conta já vinculada.');
    const nonce=random(32),verifier=random(32),digest=await hash(nonce);
    const previous=await get<string>(env,pending(uid));if(previous)await del(env,prefix+'state:'+previous);
    await put(env,prefix+'state:'+digest,{uid,expires:Date.now()+600000,verifier} satisfies State);
    await put(env,pending(uid),digest);
    return 'https://discord.com/oauth2/authorize?'+new URLSearchParams({client_id:c.id,redirect_uri:c.redirect,response_type:'code',scope:c.scope,state:nonce,code_challenge:await hash(verifier),code_challenge_method:'S256',prompt:'consent'}).toString();
  });
}
function page(status:number,message:string){return new Response(message,{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}});}
export async function rpcCallback(req:Request,env:Env):Promise<Response>{
  const c=conf(env);if(!c||req.method!=='GET')return page(404,'RPC indisponível.');
  const url=new URL(req.url),nonce=url.searchParams.get('state'),code=url.searchParams.get('code');
  const error=url.searchParams.get('error');
  if(error){
    const messages:Record<string,string>={
      invalid_scope:'O Discord recusou as permissões solicitadas. Verifique se o Discord Social SDK está habilitado para o GAMESTANCY.',
      access_denied:'O Discord não concedeu a autorização. Confira se a conta pode testar o aplicativo e se o Social SDK está habilitado.',
      unauthorized_client:'O aplicativo não está autorizado a utilizar esta integração OAuth. Confira o Social SDK no Developer Portal.',
      invalid_request:'O Discord rejeitou a solicitação OAuth. Confira as configurações da aplicação.',
      server_error:'O Discord apresentou um erro temporário.',
      temporarily_unavailable:'A autorização do Discord está temporariamente indisponível.'
    };
    return page(400,'RPC — '+(Object.hasOwn(messages,error)?messages[error]:'O Discord retornou um erro de autorização não reconhecido.')+' Abra /rpc para tentar novamente.');
  }
  if(!nonce)return page(400,'RPC — O retorno do Discord não trouxe o identificador de segurança (state). Gere um novo link pelo /rpc.');
  if(!/^[A-Za-z0-9_-]{43}$/.test(nonce))return page(400,'RPC — Identificador de segurança inválido. Gere um novo link pelo /rpc.');
  if(!code||code.length>1024)return page(400,'RPC — O retorno do Discord não trouxe um código de autorização válido. Gere um novo link pelo /rpc.');
  const progress={stage:'state'};
  try{
    const digest=await hash(nonce);
    const consumed=await env.DB.prepare('DELETE FROM bot_settings WHERE key=? RETURNING value').bind(prefix+'state:'+digest).first<{value:string}>();
    const s=consumed?JSON.parse(consumed.value) as State:null;
    if(!s||s.expires<Date.now()||!c.users.has(s.uid))return page(400,'Autorização expirada. Abra /rpc novamente.');
    progress.stage='lock';
    await locked(env,s.uid,async()=>{
      progress.stage='pending';
      if(await get<string>(env,pending(s.uid))!==digest||await get(env,account(s.uid)))throw Error('Autorização antiga.');
      await del(env,pending(s.uid));
      progress.stage='token';
      const result=await token(c,{grant_type:'authorization_code',code,redirect_uri:c.redirect,code_verifier:s.verifier});
      progress.stage='token_response';
      const t=tokens(result);
      try{
        progress.stage='identity';
        const me=await request<{id:string}>('/users/@me',{headers:bearer(t.access)});
        if(me.id!==s.uid){progress.stage='account_mismatch';throw Error('Conta incorreta.');}
        progress.stage='encryption';
        const sealed=await seal(c,s.uid,t);
        progress.stage='storage';
        await put(env,account(s.uid),{sealed,active:false,next:0,started:0} satisfies RecordData);
        progress.stage='complete';
      }catch(e){await token(c,{token:t.refresh,token_type_hint:'refresh_token'},'/oauth2/token/revoke').catch(()=>{});throw e;}
    });
    return page(200,'Conta vinculada. Volte ao Discord, abra /rpc ou clique em Atualizar. Nenhuma atividade foi publicada automaticamente.');
  }catch(e){
    const http=e instanceof ApiError?(e.status?' (HTTP '+e.status+(e.oauthCode?' / '+e.oauthCode:'')+')':' ('+(e.oauthCode==='timeout'?'Tempo de conexão excedido':'Falha na conexão do Worker')+')'):'';
    const messages:Record<string,string>={
      state:'Falha ao validar o estado no banco de dados.',
      lock:'Outra operação está em andamento ou o banco de dados não respondeu.',
      pending:'A autorização não corresponde ao último link gerado.',
      token:'Falha na troca do código OAuth pelo token do Discord.',
      token_response:'O Discord retornou credenciais incompletas.',
      identity:'Falha ao verificar a identidade pelo Discord.',
      account_mismatch:'A conta autorizada no navegador é diferente da conta que abriu /rpc.',
      encryption:'Falha na criptografia da autorização.',
      storage:'Falha ao salvar a autorização no banco de dados.',
      complete:'A autorização foi salva; confira o painel.'
    };
    if(progress.stage==='complete')return page(200,'Conta vinculada. Atualize o painel /rpc.');
    console.warn('[RPC OAuth]',progress.stage,http);
    return page(400,'RPC — '+messages[progress.stage]+http+' Abra /rpc e gere um novo link.');
  }
}
export function validRpcUrl(value:string,max=256):boolean{
  try{const u=new URL(value);return value.length<=max&&['https:','http:'].includes(u.protocol)&&!!u.hostname&&!u.username&&!u.password;}catch{return false;}
}
export function activityPayload(app:string,d:RpcDraft,started:number,origin=''){
  const imageOk=(s:string)=>!s||/^[a-zA-Z0-9_-]{1,128}$/.test(s)||ownedAssetUrl(s,origin);
  if(!d.name.trim()||d.name.length>128||!Object.hasOwn(tmap,d.type)||d.details.length>128||d.state.length>128||!imageOk(d.image)||!imageOk(d.smallImage??''))throw Error('Modelo inválido. Revise os campos.');
  const urlFields=[d.detailsUrl,d.stateUrl,d.largeUrl,d.smallUrl,d.button1Url,d.button2Url];
  if(urlFields.some(x=>x&&!validRpcUrl(x)))throw Error('Use links HTTP ou HTTPS válidos, com até 256 caracteres.');
  const labels=[d.button1??'',d.button2??''],urls=[d.button1Url??'',d.button2Url??''];
  if(labels.some((l,i)=>l.length>32||!!l!==!!urls[i]))throw Error('Cada botão precisa de título e link.');
  const links=labels.flatMap((l,i)=>l?[{label:l,url:urls[i]}]:[]);
  if(d.type==='streaming'&&(!d.streamUrl||!validRpcUrl(d.streamUrl,512)||!['twitch.tv','www.twitch.tv','youtube.com','www.youtube.com','youtu.be'].includes(new URL(d.streamUrl).hostname)))throw Error('Informe um link válido da Twitch ou do YouTube.');
  const assets={...(d.image?{large_image:d.image,...(d.largeText?{large_text:d.largeText.slice(0,128)}:{}),...(d.largeUrl?{large_url:d.largeUrl}:{})}:{}),...(d.smallImage?{small_image:d.smallImage,...(d.smallText?{small_text:d.smallText.slice(0,128)}:{}),...(d.smallUrl?{small_url:d.smallUrl}:{})}:{})};
  const timer=d.timer??(d.clock?'elapsed':'none');
  const offset=d.offset??0,duration=d.duration??0;
  if(!Number.isInteger(offset)||offset<0||offset>5256000||!Number.isInteger(duration)||duration<0||duration>525600||!['elapsed','countdown','progress','none','date'].includes(timer))throw Error('Tempo inválido. Revise o cronômetro.');
  const start=timer==='date'?d.startAt??0:started-offset*60000;
  if(timer==='date'&&(!Number.isFinite(start)||start<=0||start>Date.now()))throw Error('Informe uma data inicial válida no passado.');
  if((timer==='countdown'||timer==='progress')&&duration<1)throw Error('Informe uma duração maior que zero.');
  const timestamps=timer==='none'?undefined:timer==='countdown'?{end:started+duration*60000}:timer==='progress'?{start:started,end:started+duration*60000}:{start};
  const party=!!d.partyMax||!!d.partyCurrent;
  if(party&&(!Number.isInteger(d.partyCurrent)||!Number.isInteger(d.partyMax)||d.partyCurrent!<1||d.partyMax!<d.partyCurrent!||d.partyMax!>10000))throw Error('Informe uma quantidade de grupo válida.');
  const displays:Record<string,number>={name:0,state:1,details:2};
  return {name:d.name.trim(),type:tmap[d.type],application_id:app,platform:'desktop',
    ...(d.type==='streaming'?{url:d.streamUrl}:{}),
    ...(d.details?{details:d.details,...(d.detailsUrl?{details_url:d.detailsUrl}:{})}:{}),
    ...(d.state?{state:d.state,...(d.stateUrl?{state_url:d.stateUrl}:{})}:{}),
    ...(Object.keys(assets).length?{assets}:{}),...(timestamps?{timestamps}:{}),
    ...(d.display&&Object.hasOwn(displays,d.display)?{status_display_type:displays[d.display]}:{}),
    ...(links.length?{buttons:links.map(x=>x.label),metadata:{button_urls:links.map(x=>x.url)}}:{}),
    ...(party?{party:{size:[d.partyCurrent,d.partyMax]}}:{})};
}
async function publish(env:Env,c:Conf,uid:string,row:RecordData){
  if(!row.activity)throw Error('Configure a atividade primeiro.');
  const activity=activityPayload(c.id,row.activity,row.started,assetOrigin(env));
  const t=await fresh(env,c,uid,row);
  const existing=t.session&&Number(t.sessionExpires)>Date.now()?t.session:undefined;
  const result=await request<{token:string;activities:unknown[]}>('/users/@me/headless-sessions',{method:'POST',headers:bearer(t.access),body:JSON.stringify({activities:[activity],...(existing?{token:existing}:{})})});
  if(!result?.token)throw Error('Discord não confirmou a sessão.');
  t.session=result.token;t.sessionExpires=Date.now()+20*60000;
  row.sealed=await seal(c,uid,t);row.active=true;row.next=Date.now()+8*60000;delete row.error;
  await put(env,account(uid),row);
}
async function stop(env:Env,c:Conf,uid:string,row:RecordData){
  row.active=false;row.next=0;await put(env,account(uid),row);
  const original=await unseal(c,uid,row.sealed);
  if(!original.session||Number(original.sessionExpires)<=Date.now())return;
  const t=await fresh(env,c,uid,row);
  await request('/users/@me/headless-sessions/delete',{method:'POST',headers:bearer(t.access),body:JSON.stringify({token:t.session})});
  delete t.session;delete t.sessionExpires;row.sealed=await seal(c,uid,t);delete row.error;
  await put(env,account(uid),row);
}
export async function rpcControl(env:Env,uid:string,op:'publish'|'stop'|'unlink',draft:RpcDraft,resetClock=false):Promise<string>{
  const c=conf(env);if(!c?.users.has(uid))throw Error('Beta não configurado para esta conta.');
  return locked(env,uid,async()=>{
    const row=await get<RecordData>(env,account(uid));
    if(!row)throw Error('Vincule sua conta primeiro.');
    try{
      if(op==='publish'){
        activityPayload(c.id,draft,Date.now(),assetOrigin(env));
        const old=row.activity;
        const changedTimer=old?.timer!==draft.timer||old?.offset!==draft.offset||old?.duration!==draft.duration||old?.startAt!==draft.startAt||old?.clock!==draft.clock;
        row.activity=draft;row.started=row.active&&!changedTimer&&!resetClock?row.started:Date.now();
        await publish(env,c,uid,row);
        return 'Discord aceitou a sessão. Confira seu perfil.';
      }
      if(op==='stop'){await stop(env,c,uid,row);return 'Renovação parada e sessão encerrada.';}
      await stop(env,c,uid,row).catch(()=>{});
      const latest=await get<RecordData>(env,account(uid))||row;
      const t=await unseal(c,uid,latest.sealed);
      await token(c,{token:t.refresh,token_type_hint:'refresh_token'},'/oauth2/token/revoke');
      await del(env,account(uid));await del(env,pending(uid));
      return 'Conta desvinculada e autorização revogada.';
    }catch(e){
      const latest=await get<RecordData>(env,account(uid))||row;
      latest.error=rpcError(e);if(op!=='publish')latest.active=false;
      await put(env,account(uid),latest);throw e;
    }
  });
}
export function rpcError(e:unknown):string{
  if(e instanceof ApiError)return 'Discord recusou a operação (HTTP '+e.status+'). '+(e.status===401||e.status===403?'Confira as permissões OAuth da aplicação.':'Tente atualizar o painel.');
  const message=e instanceof Error?e.message:'';
  return ['Vincule sua conta primeiro.','Modelo inválido. Revise os campos.','Outra operação em andamento. Atualize o painel e tente novamente.','Conta já vinculada.','Beta não configurado para esta conta.','Discord não confirmou a sessão.','Use links HTTP ou HTTPS válidos, com até 256 caracteres.','Cada botão precisa de título e link.','Informe um link válido da Twitch ou do YouTube.','Tempo inválido. Revise o cronômetro.','Informe uma data inicial válida no passado.','Informe uma duração maior que zero.','Informe uma quantidade de grupo válida.'].includes(message)?message:'Não foi possível confirmar a operação RPC. Atualize o painel.';
}
export async function renewRpc(env:Env){
  const c=conf(env);if(!c)return;
  await env.DB.prepare("DELETE FROM bot_settings WHERE key LIKE 'rpc_cloud:state:%' AND CAST(json_extract(value,'$.expires') AS INTEGER) < ?").bind(Date.now()).run();
  for(const uid of c.users){
    try{
      const row=await get<RecordData>(env,account(uid));if(!row?.active||row.next>Date.now())continue;
      await locked(env,uid,async()=>{
        const latest=await get<RecordData>(env,account(uid));if(!latest?.active||latest.next>Date.now())return;
        try{await publish(env,c,uid,latest);}
        catch(e){
          const saved=await get<RecordData>(env,account(uid))||latest;
          saved.active=!(e instanceof ApiError&&[400,401,403,404].includes(e.status));
          saved.next=Date.now()+Math.max(120,e instanceof ApiError?e.retry:120)*1000;
          saved.error=rpcError(e);await put(env,account(uid),saved);
        }
      });
    }catch{console.warn('[RPC] Renovação não concluída.');}
  }
}
