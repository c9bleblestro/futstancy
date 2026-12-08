import type { Env } from './types.ts';
export type RpcAttachment={url:string;size:number;content_type?:string;width?:number;height?:number};
const MAX=1024*1024;
const hosts=new Set(['cdn.discordapp.com','media.discordapp.net']);
const key=(id:string)=>'rpc_asset:'+id;
const validId=(s:string)=>/^[a-f0-9]{24}-[a-f0-9-]{36}$/.test(s);
async function owner(uid:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(uid))).slice(0,12),x=>x.toString(16).padStart(2,'0')).join('');}
export function assetOrigin(env:Env){try{const u=new URL(env.RPC_REDIRECT_URI??'');return u.protocol==='https:'?u.origin:'';}catch{return '';}}
export function ownedAssetUrl(v:string,origin:string){try{const u=new URL(v);return !!origin&&u.origin===origin&&!u.search&&!u.hash&&!u.username&&!u.password&&u.pathname.startsWith('/rpc/assets/')&&validId(u.pathname.slice(12));}catch{return false;}}
export function imageMime(b:Uint8Array):string{
  const s=(start:number,n:number)=>String.fromCharCode(...b.slice(start,start+n));
  if(b.length>=24&&s(0,8)==='\x89PNG\r\n\x1a\n'&&s(12,4)==='IHDR')return 'image/png';
  if(b.length>=12&&b[0]===255&&b[1]===216&&b[2]===255)return 'image/jpeg';
  if(b.length>=13&&['GIF87a','GIF89a'].includes(s(0,6)))return 'image/gif';
  if(b.length>=16&&s(0,4)==='RIFF'&&s(8,4)==='WEBP')return 'image/webp';
  return '';
}
async function bytes(r:Response){if(!r.body)throw Error('Imagem vazia.');const reader=r.body.getReader();const chunks:Uint8Array[]=[];let n=0;try{while(true){const x=await reader.read();if(x.done)break;n+=x.value.length;if(n>MAX)throw Error('A imagem deve ter até 1 MB.');chunks.push(x.value);}}finally{await reader.cancel().catch(()=>{});}const out=new Uint8Array(n);let offset=0;for(const c of chunks){out.set(c,offset);offset+=c.length;}return out;}
function encode(b:Uint8Array){let s='';for(let i=0;i<b.length;i+=8192)s+=String.fromCharCode(...b.subarray(i,i+8192));return btoa(s);}
export async function storeRpcImage(env:Env,uid:string,a:RpcAttachment):Promise<string>{
  const origin=assetOrigin(env);if(!origin)throw Error('O endereço do RPC não está configurado.');
  if(!a||!Number.isInteger(a.size)||a.size<=0||a.size>MAX)throw Error('Anexe uma imagem de até 1 MB.');
  if((a.width??0)>4096||(a.height??0)>4096)throw Error('Use uma imagem de até 4096 pixels por lado.');
  const u=new URL(a.url);if(u.protocol!=='https:'||!hosts.has(u.hostname)||u.port||u.username||u.password||!/^\/(?:ephemeral-)?attachments\//.test(u.pathname))throw Error('Anexo inválido.');
  const tag=await owner(uid);
  const count=await env.DB.prepare("SELECT COUNT(*) AS n FROM bot_settings WHERE key LIKE ?").bind('rpc_asset:'+tag+'-%').first<{n:number}>();
  if((count?.n??0)>=24)throw Error('Limite temporário de imagens. Remova as que não usa e tente novamente mais tarde.');
  const res=await fetch(u.href,{redirect:'manual',signal:AbortSignal.timeout(12000)});
  if(!res.ok)throw Error('Não consegui baixar o anexo do Discord.');
  const b=await bytes(res),mime=imageMime(b);if(!mime)throw Error('Use PNG, JPG, GIF ou WebP.');
  const id=tag+'-'+crypto.randomUUID(),url=origin+'/rpc/assets/'+id;
  await env.DB.prepare('INSERT INTO bot_settings(key,value) VALUES(?,?)').bind(key(id),JSON.stringify({mime,data:encode(b),created:Date.now(),url})).run();
  return url;
}
export async function serveRpcImage(req:Request,env:Env){
  const u=new URL(req.url),id=u.pathname.slice(12);
  if(!['GET','HEAD'].includes(req.method)||!validId(id))return new Response('Not found',{status:404});
  const r=await env.DB.prepare('SELECT value FROM bot_settings WHERE key=?').bind(key(id)).first<{value:string}>();
  if(!r)return new Response('Not found',{status:404});
  const obj=JSON.parse(r.value) as {mime:string;data:string};
  if(!['image/png','image/jpeg','image/gif','image/webp'].includes(obj.mime))return new Response('Not found',{status:404});
  const b=Uint8Array.from(atob(obj.data),c=>c.charCodeAt(0));
  return new Response(req.method==='HEAD'?null:b,{headers:{'Content-Type':obj.mime,'Content-Length':String(b.length),'Cache-Control':'public, max-age=300','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"}});
}
// Keep images referenced by a saved draft or the published snapshot; expire replaced uploads after one hour.
export async function cleanRpcImages(env:Env){
  await env.DB.prepare("DELETE FROM bot_settings AS a WHERE a.key LIKE 'rpc_asset:%' AND CAST(json_extract(a.value,'$.created') AS INTEGER) < ? AND NOT EXISTS (SELECT 1 FROM bot_settings AS d WHERE (d.key LIKE 'rpc_studio:%' OR d.key LIKE 'rpc_cloud:account:%') AND (instr(d.value,json_extract(a.value,'$.url'))>0))").bind(Date.now()-3600000).run();
}
