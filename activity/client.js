import {DiscordSDK} from '@discord/embedded-app-sdk';
import {mountDirectory} from './directory.js';
const root=document.getElementById('app');
let session='';
async function api(path,body){
 const r=await fetch('/.proxy/activity/'+path,{method:'POST',headers:{'content-type':'application/json',...(session?{authorization:'Bearer '+session}:{})},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok)throw Error(data.error||'Serviço indisponível.');return data;
}
async function boot(){
 try{
  if(!new URLSearchParams(location.search).has('frame_id'))throw Error('Abra pelo menu de Atividades de um servidor Discord.');
  const config=await (await fetch('/.proxy/activity/config')).json();
  if(!config.clientId)throw Error('Aplicativo ainda não configurado.');
  const sdk=new DiscordSDK(config.clientId);await sdk.ready();
  if(!sdk.guildId)throw Error('Abra a Activity dentro de um servidor Discord.');
  const {code}=await sdk.commands.authorize({client_id:config.clientId,response_type:'code',state:crypto.randomUUID(),prompt:'none',scope:['identify']});
  const auth=await api('token',{code});await sdk.commands.authenticate({access_token:auth.access_token});session=auth.session;
  await mountDirectory(root,body=>api('server',{guildId:sdk.guildId,...body}));
 }catch(err){
  root.replaceChildren();const m=document.createElement('main');m.className='boot';const h=document.createElement('h1');h.textContent='Gamestancy';const p=document.createElement('p');p.textContent=err.message||'Não foi possível conectar.';const b=document.createElement('button');b.textContent='Tentar novamente';b.onclick=()=>location.reload();m.append(h,p,b);root.append(m);
 }
}
boot();
