import type {Env} from './types.ts';
const json=(v:unknown,status=200)=>new Response(JSON.stringify(v),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
const snow=(v:unknown):v is string=>typeof v==='string'&&/^\d{15,22}$/.test(v);
type User={id:string;username:string;global_name?:string|null;avatar?:string|null;bot?:boolean};
type Member={user?:User;nick?:string|null;avatar?:string|null;joined_at?:string};
type Guild={id:string;name:string;icon?:string|null;approximate_member_count?:number;approximate_presence_count?:number;premium_subscription_count?:number;premium_tier?:number;roles?:unknown[]};
const safeHash=(v:unknown)=>typeof v==='string'&&/^(a_)?[a-f0-9]{32}$/.test(v)?v:null;
const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:null;
function publicMember(m:Member,guild:string){
 const u=m.user;if(!u||!snow(u.id))return null;
 const custom=safeHash(m.avatar),avatar=safeHash(u.avatar);
 const image=custom?'https://cdn.discordapp.com/guilds/'+guild+'/users/'+u.id+'/avatars/'+custom+'.png?size=80':avatar?'https://cdn.discordapp.com/avatars/'+u.id+'/'+avatar+'.png?size=80':'https://cdn.discordapp.com/embed/avatars/'+Number((BigInt(u.id)>>22n)%6n)+'.png';
 return {id:u.id,name:m.nick||u.global_name||u.username,username:u.username,avatar:image,bot:u.bot===true,joinedAt:m.joined_at||null};
}
export async function serverDirectory(env:Env,uid:string,body:Record<string,unknown>){
 const guild=body.guildId;
 if(!snow(guild))return json({error:'Abra a Activity em um canal de um servidor Discord.'},400);
 if(!env.DISCORD_BOT_TOKEN)return json({error:'O bot ainda não está configurado para consultar o servidor.'},503);
 const discord=(path:string)=>fetch('https://discord.com/api/v10'+path,{headers:{authorization:'Bot '+env.DISCORD_BOT_TOKEN},signal:AbortSignal.timeout(9000)});
 // Membership is checked on the server, never inferred from the client guild ID.
 const membership=await discord('/guilds/'+guild+'/members/'+uid);
 if(!membership.ok)return json({error:membership.status===404||membership.status===403?'Você precisa ser membro deste servidor e o Gamestancy deve estar instalado nele.':'Não foi possível verificar seu acesso ao servidor.'},membership.status===404||membership.status===403?403:503);
 const after=body.after;if(after!==undefined&&after!==null&&!snow(after))return json({error:'Página inválida.'},400);
 const query=typeof body.query==='string'?body.query.trim().slice(0,80):'';
 const membersPath=query?'/guilds/'+guild+'/members/search?limit=100&query='+encodeURIComponent(query):'/guilds/'+guild+'/members?limit=100'+(after?'&after='+after:'');
 const [g,m]=await Promise.all([discord('/guilds/'+guild+'?with_counts=true'),discord(membersPath)]);
 if(!g.ok)return json({error:'Não foi possível consultar as estatísticas do servidor.'},503);
 const data=await g.json() as Guild;
 const hash=safeHash(data.icon);
 const list=m.ok?await m.json() as Member[]:[];
 const members=Array.isArray(list)?list.map(x=>publicMember(x,guild)).filter(x=>x!==null):[];
 return json({server:{id:guild,name:data.name,icon:hash?'https://cdn.discordapp.com/icons/'+guild+'/'+hash+'.png?size=128':null,members:count(data.approximate_member_count),online:count(data.approximate_presence_count),boosts:count(data.premium_subscription_count),boostLevel:count(data.premium_tier),roles:Array.isArray(data.roles)?Math.max(0,data.roles.length-1):null},members,next:!query&&members.length===100?members[99].id:null,query,memberListError:m.ok?null:m.status===403?'A lista de membros requer a permissão Server Members Intent do aplicativo Gamestancy.':m.status===429?'O Discord limitou temporariamente as consultas. Tente novamente.':'Não foi possível carregar a lista de membros.',updatedAt:Date.now()});
}
