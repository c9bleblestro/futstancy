import type { Env, Interaction } from './types.ts';
import { rows,button,stringSelect,V2 } from './ui.ts';

type Draft={name:string;details:string;state:string;image:string;type:string;clock:boolean};
const kinds={playing:'Jogando',listening:'Ouvindo',watching:'Assistindo',competing:'Competindo'} as const;
const blank=():Draft=>({name:'',details:'',state:'',image:'',type:'playing',clock:true});
const key=(uid:string)=>'rpc_studio:'+uid;
const safe=(s:string)=>s.replace(/[\r\n]/g,' ').replace(/([\\*_~|\x60<>])/g,'\\$1');
const clean=(v:unknown)=>typeof v==='string'?v.trim().slice(0,128):'';
function normalize(raw:Partial<Draft>):Draft {
  return {name:clean(raw.name),details:clean(raw.details),state:clean(raw.state),image:clean(raw.image),type:typeof raw.type==='string'&&Object.hasOwn(kinds,raw.type)?raw.type:'playing',clock:raw.clock!==false};
}
async function load(env:Env,uid:string):Promise<Draft>{
  const r=await env.DB.prepare('SELECT value FROM bot_settings WHERE key=?').bind(key(uid)).first<{value:string}>();
  try{return r?normalize(JSON.parse(r.value)):blank();}catch{return blank();}
}
async function save(env:Env,uid:string,draft:Draft){
  await env.DB.prepare('INSERT INTO bot_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key(uid),JSON.stringify(draft)).run();
}
const text=(content:string)=>({type:10,content});
const separator=()=>({type:14,divider:true,spacing:1});
const custom=(uid:string,op:string)=>'rpcstudio:'+uid+':'+op;
function reply(content:string){return {type:4,data:{flags:64|V2,components:[{type:17,components:[text(content)]}],allowed_mentions:{parse:[]}}};}
export function rpcPanel(uid:string,draft:Draft,update=false,notice=''){
  const label=kinds[draft.type as keyof typeof kinds]??kinds.playing;
  const content=[
    text('## ✦ GAMESTANCY / RPC\n-# ESTÚDIO DE ATIVIDADE · BETA'),
    text('**Prévia**　•　'+label.toUpperCase()+'\n**'+(safe(draft.name)||'Nome da atividade')+'**\n'+(safe(draft.details)||'-# Primeira linha')+'\n'+(safe(draft.state)||'-# Segunda linha')+'\n'+(draft.clock?'◷ Cronômetro ligado':'-# Sem cronômetro')+'\n-# Imagem: '+(safe(draft.image)||'Nenhuma')),
    separator(),
    text('**Personalizar**\n-# Suas alterações são salvas automaticamente. '+(notice?safe(notice):'Use os campos abaixo.')),
    stringSelect(custom(uid,'type'),'Tipo de atividade',Object.entries(kinds).map(([value,label])=>({value,label,default:draft.type===value}))),
    ...rows([button('Nome e textos',custom(uid,'texts')),button('Imagem',custom(uid,'image')),button(draft.clock?'Cronômetro: sim':'Cronômetro: não',custom(uid,'clock'))]),
    separator(),
    text('**Conexão:** indisponível · beta\n-# O editor salva o modelo. A publicação real depende da integração autorizada com o Discord.'),
    ...rows([button('Vincular Discord',custom(uid,'connect'),2,true),button('Ativar RPC',custom(uid,'publish'),3,true),button('Atualizar',custom(uid,'refresh'))])
  ];
  return {type:update?7:4,data:{flags:update?V2:V2|64,components:[{type:17,components:content}],allowed_mentions:{parse:[]}}};
}
function field(id:string,label:string,value:string,placeholder:string,required=false){
  return {type:18,label,component:{type:4,custom_id:id,style:1,placeholder,max_length:128,required,...(value?{value}:{})}};
}
export function rpcModal(uid:string,draft:Draft,kind:'texts'|'image'){
  return {type:9,data:{custom_id:custom(uid,kind==='texts'?'texts_submit':'image_submit'),title:kind==='texts'?'Identidade da atividade':'Imagem da atividade',components:kind==='texts'?[field('name','Nome da atividade',draft.name,'Ex.: GAMESTANCY',true),field('details','Detalhes · primeira linha',draft.details,'Ex.: Explorando novos mundos'),field('state','Estado · segunda linha',draft.state,'Ex.: No servidor Substancy')]:[field('image','Chave da imagem cadastrada',draft.image,'Ex.: logo_gamestancy')]}};
}
export async function handleRpcStudio(i:Interaction,env:Env,uid:string):Promise<object>{
  if(i.type===2&&i.data?.name==='rpc')return rpcPanel(uid,await load(env,uid));
  const [,owner,op]=String(i.data?.custom_id??'').split(':');
  if(owner!==uid)return reply('Este painel é privado.');
  const draft=await load(env,uid);
  if(i.type===3){
    if(op==='texts'||op==='image')return rpcModal(uid,draft,op);
    if(op==='clock'){draft.clock=!draft.clock;await save(env,uid,draft);}
    else if(op==='type'){
      const v=i.data?.values?.[0]??'';
      if(!Object.hasOwn(kinds,v))return reply('Tipo inválido.');
      draft.type=v;await save(env,uid,draft);
    }else if(op!=='refresh')return reply('A conexão RPC ainda não está habilitada.');
    return rpcPanel(uid,draft,true);
  }
  if(i.type===5){
    const entries=i.data?.components?.flatMap(r=>[...(r.component?[r.component]:[]),...(r.components??[])])??[];
    const value=(name:string)=>clean(entries.find(x=>x.custom_id===name)?.value);
    if(op==='texts_submit'){
      const name=value('name');if(!name)return reply('Informe o nome da atividade.');
      draft.name=name;draft.details=value('details');draft.state=value('state');
    }else if(op==='image_submit'){
      const image=value('image');if(image&&!/^[a-zA-Z0-9_-]{1,128}$/.test(image))return reply('Use uma chave de imagem cadastrada.');
      draft.image=image;
    }else return reply('Ação inválida.');
    await save(env,uid,draft);
    return rpcPanel(uid,draft,true,'Modelo salvo.');
  }
  return reply('Ação inválida.');
}
