import { rpcStatus, oauthLink, rpcControl, rpcError, validRpcUrl, type RpcStatus, type RpcDraft } from './rpc-cloud.ts';
import { storeRpcImage, ownedAssetUrl, assetOrigin, type RpcAttachment } from './rpc-assets.ts';
import type { Env, Interaction } from './types.ts';
import { rows,button,stringSelect,V2 } from './ui.ts';

const kinds={playing:'Jogando',streaming:'Transmitindo',listening:'Ouvindo',watching:'Assistindo',competing:'Competindo'} as const;
const timers={elapsed:'Tempo decorrido',none:'Sem relógio',countdown:'Contagem regressiva',progress:'Barra de progresso',date:'Desde uma data'} as const;
const displays={default:'Padrão do Discord',name:'Nome da atividade',details:'Primeira linha',state:'Segunda linha'} as const;
const blank=():RpcDraft=>({name:'',details:'',state:'',image:'',type:'playing',clock:true});
const key=(uid:string)=>'rpc_studio:'+uid;
const safe=(s:string)=>s.replace(/[\r\n]/g,' ').replace(/([\\*_~|\x60<>])/g,'\\$1');
const clean=(v:unknown,max=128)=>typeof v==='string'?v.trim().slice(0,max):'';
function normalize(raw:Partial<RpcDraft>):RpcDraft {
  return {...blank(),...raw,name:clean(raw.name),details:clean(raw.details),state:clean(raw.state),image:clean(raw.image,313),smallImage:clean(raw.smallImage,313),type:typeof raw.type==='string'&&Object.hasOwn(kinds,raw.type)?raw.type:'playing',clock:raw.clock!==false};
}
async function load(env:Env,uid:string):Promise<RpcDraft>{
  const r=await env.DB.prepare('SELECT value FROM bot_settings WHERE key=?').bind(key(uid)).first<{value:string}>();
  try{return r?normalize(JSON.parse(r.value)):blank();}catch{return blank();}
}
async function save(env:Env,uid:string,draft:RpcDraft){
  await env.DB.prepare('INSERT INTO bot_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(key(uid),JSON.stringify(draft)).run();
}
const text=(content:string)=>({type:10,content});
const separator=()=>({type:14,divider:true,spacing:1});
const custom=(uid:string,op:string)=>'rpcstudio:'+uid+':'+op;
function reply(content:string){return {type:4,data:{flags:64|V2,components:[{type:17,components:[text(content)]}],allowed_mentions:{parse:[]}}};}
const sections={home:'Visão geral',visual:'Imagens',links:'Links e botões',time:'Tempo e grupo'} as const;
type Page=keyof typeof sections;
const show=(v:string|undefined,placeholder:string)=>v?safe(v):placeholder;
function panelPage(uid:string,d:RpcDraft,status:RpcStatus,page:Page='home',update=false,notice='',origin='',authorization?:string,confirm=false){
  const label=kinds[d.type as keyof typeof kinds]??kinds.playing;
  const timer=d.timer??(d.clock?'elapsed':'none');
  const preview=text('**'+label+' '+show(d.name,'Sua atividade')+'**\n'+show(d.details,'-# Primeira linha')+'\n'+show(d.state,'-# Segunda linha')+'\n-# '+(timers[timer as keyof typeof timers]??timers.elapsed)+(d.partyMax?' · Grupo '+d.partyCurrent+'/'+d.partyMax:''));
  const media=[d.image,d.smallImage??''].filter(x=>ownedAssetUrl(x,origin));
  const selected=(v:string,opts:Record<string,string>)=>Object.entries(opts).map(([value,label])=>({value,label,default:v===value}));
  const edit=(label:string,op:string,style=2,disabled=false)=>button(label,custom(uid,op),style,disabled);
  const content:object[]=[
    text('## GAMESTANCY · RPC Studio\n-# PERSONALIZE SUA ATIVIDADE NO DISCORD'),
    text('**'+(status.connected?'Conta vinculada':status.available?'Conta não vinculada':'Beta indisponível')+'**  ·  '+(status.active?'RPC em renovação':'RPC não confirmado como ativo')),
    separator(),...(page==='home'&&media.length?[{type:9,components:[preview],accessory:{type:11,media:{url:media[0]}}}]:[preview]),
    separator(),
    stringSelect(custom(uid,'page'),'Abrir categoria',selected(page,sections)),
  ];
  if(page==='home'){
    content.push(text('**Identidade**\n-# Escolha como a atividade aparece no perfil.'),
      stringSelect(custom(uid,'type'),'Tipo de atividade',selected(d.type,kinds)),
      ...rows([edit('Editar textos','texts'),...(d.type==='streaming'?[edit('Link da transmissão','stream')]:[])]),
      stringSelect(custom(uid,'display'),'Texto exibido na lista de membros',selected(d.display??'default',displays)));
  }else if(page==='visual'){
    content.push(text('**Imagens do perfil**\n-# Anexe arquivos do celular. PNG, JPG, GIF ou WebP, até 1 MB cada. As imagens serão públicas quando utilizadas na atividade.'),
      ...(media.length?[{type:12,items:media.map(url=>({media:{url}}))}]:[]),
      text('Imagem grande: '+(d.image?'configurada':'não definida')+' · Imagem pequena: '+(d.smallImage?'configurada':'não definida')),
      ...rows([edit('Anexar imagem grande','large'),edit('Anexar imagem pequena','small')]),
      ...rows([edit('Remover grande','clearlarge',2,!d.image),edit('Remover pequena','clearsmall',2,!d.smallImage),edit('Textos e links das imagens','imageText')]));
  }else if(page==='links'){
    content.push(text('**Interações do perfil**\n-# Até dois botões. Os links são opcionais; o Discord pode ocultá-los para o próprio dono do perfil.'),
      text('Botão 1: '+show(d.button1,'não definido')+'\nBotão 2: '+show(d.button2,'não definido')+'\n-# Primeira linha: '+(d.detailsUrl?'com link':'sem link')+' · Segunda linha: '+(d.stateUrl?'com link':'sem link')),
      ...rows([edit('Editar botões','buttons'),edit('Links nos textos','textlinks')]));
  }else{
    content.push(text('**Cronômetro e grupo**\n-# Selecione o modo e ajuste o tempo ou a data.'),
      stringSelect(custom(uid,'timer'),'Modo de tempo',selected(timer,timers)),
      text('-# Duração: '+(d.duration??0)+' min · Tempo já decorrido: '+(d.offset??0)+' min'+(d.startAt?' · Desde <t:'+Math.floor(d.startAt/1000)+':D>':'')),
      ...rows([edit('Ajustar tempo','time'),edit('Tamanho do grupo','party'),edit('Reiniciar relógio','resetclock',2,!status.active)]));
  }
  content.push(separator(),text('-# '+(notice?safe(notice):status.error?safe(status.error):'Alterações salvas no modelo. Publique para aplicar ao perfil.')));
  if(authorization)content.push({type:1,components:[{type:2,style:5,label:'Autorizar no Discord',url:authorization}]});
  content.push(...rows(confirm?[edit('Confirmar desvinculação','unlink',4,!status.available),edit('Cancelar','cancel')]:[
    edit(status.active?'Atualizar RPC':'Ativar RPC','publish',3,!status.available||!status.connected||!d.name),
    ...(status.connected?[edit('Desativar','stop',4,!status.available),edit('Desvincular','confirm',2,!status.available)]:[edit('Vincular Discord','connect',2,!status.available)]),edit('Atualizar painel','refresh')]));
  return {type:update?7:4,data:{flags:update?V2:V2|64,components:[{type:17,components:content}],allowed_mentions:{parse:[]}}};
}
export function rpcPanel(uid:string,draft:RpcDraft,update=false,notice='',status:RpcStatus={available:false,connected:false,active:false},authorization?:string,confirm=false){return panelPage(uid,draft,status,'home',update,notice,'',authorization,confirm);}
function field(id:string,label:string,value:string,placeholder:string,max=128,required=false){
  return {type:18,label,component:{type:4,custom_id:id,style:1,placeholder,max_length:max,required,...(value?{value}:{})}};
}
const upload=(id:string,label:string)=>({type:18,label,description:'Escolha uma imagem pública de até 1 MB.',component:{type:19,custom_id:id,min_values:1,max_values:1,required:true}});
function dateValue(n?:number){return n?new Date(n).toISOString().slice(0,10):'';}
export function rpcModal(uid:string,d:RpcDraft,kind:string){
  const f=field;
  const options:Record<string,{title:string;components:object[]}>={
    texts:{title:'Identidade da atividade',components:[f('name','Nome da atividade',d.name,'Ex.: June 6th.',128,true),f('details','Primeira linha',d.details,'Ex.: Minha música favorita'),f('state','Segunda linha',d.state,'Ex.: ♡')]},
    stream:{title:'Transmissão',components:[f('streamUrl','Link Twitch ou YouTube',d.streamUrl??'','https://www.twitch.tv/...',512,true)]},
    large:{title:'Imagem principal',components:[upload('file','Anexar imagem grande'),f('largeText','Texto ao passar o mouse',d.largeText??'','Opcional')]},
    small:{title:'Imagem pequena',components:[upload('file','Anexar imagem pequena'),f('smallText','Texto ao passar o mouse',d.smallText??'','Opcional')]},
    imageText:{title:'Detalhes das imagens',components:[f('largeText','Texto da imagem grande',d.largeText??'','Opcional'),f('smallText','Texto da imagem pequena',d.smallText??'','Opcional'),f('largeUrl','Link da imagem grande',d.largeUrl??'','https://...',256),f('smallUrl','Link da imagem pequena',d.smallUrl??'','https://...',256)]},
    buttons:{title:'Botões do Rich Presence',components:[f('button1','Título do botão 1',d.button1??'','Ex.: Meu servidor',32),f('button1Url','Link do botão 1',d.button1Url??'','https://...',256),f('button2','Título do botão 2',d.button2??'','Ex.: Meu perfil',32),f('button2Url','Link do botão 2',d.button2Url??'','https://...',256)]},
    textlinks:{title:'Links nas linhas de texto',components:[f('detailsUrl','Link da primeira linha',d.detailsUrl??'','https://...',256),f('stateUrl','Link da segunda linha',d.stateUrl??'','https://...',256)]},
    time:{title:'Personalizar o cronômetro',components:[f('offset','Minutos já decorridos',d.offset?String(d.offset):'','Ex.: 120',7),f('duration','Duração em minutos',d.duration?String(d.duration):'','Ex.: 60',6),f('date','Data inicial (DD/MM/AAAA, BRT)',dateValue(d.startAt).split('-').reverse().join('/'),'Ex.: 06/06/2026',10)]},
    party:{title:'Tamanho do grupo',components:[f('partyCurrent','Pessoas no grupo',d.partyCurrent?String(d.partyCurrent):'','Ex.: 2',5),f('partyMax','Capacidade total',d.partyMax?String(d.partyMax):'','Ex.: 5',5)]}
  };
  const m=options[kind==='image'?'large':kind];if(!m)return reply('Ação inválida.');
  return {type:9,data:{custom_id:custom(uid,(kind==='image'?'large':kind)+'_submit'),title:m.title,components:m.components}};
}
const pageFor=(op:string):Page=>/^(large|small|image|clear)/.test(op)?'visual':/^(buttons|textlinks)/.test(op)?'links':/^(time|party|resetclock)/.test(op)?'time':'home';
function number(s:string,max:number){if(!s)return 0;if(!/^\d+$/.test(s)||Number(s)>max)throw Error('Informe um número válido.');return Number(s);}
function parseDate(s:string){if(!s)return undefined;const m=/^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);if(!m)throw Error('Use a data no formato DD/MM/AAAA.');const n=Date.UTC(Number(m[3]),Number(m[2])-1,Number(m[1]),3);const date=new Date(n);if(date.getUTCDate()!==Number(m[1])||date.getUTCMonth()!==Number(m[2])-1||date.getUTCFullYear()!==Number(m[3])||n<=0||n>Date.now())throw Error('Informe uma data válida no passado.');return n;}
export async function handleRpcStudio(i:Interaction,env:Env,uid:string):Promise<object>{
  const origin=assetOrigin(env);
  if(i.type===2&&i.data?.name==='rpc')return panelPage(uid,await load(env,uid),await rpcStatus(env,uid),'home',false,'',origin);
  const [,owner,op]=String(i.data?.custom_id??'').split(':');
  if(owner!==uid)return reply('Este painel é privado.');
  const draft=await load(env,uid);
  const render=async(page:Page='home',notice='',authorization?:string,confirm=false)=>panelPage(uid,draft,await rpcStatus(env,uid),page,true,notice,origin,authorization,confirm);
  if(i.type===3){
    if(['texts','image','large','small','imageText','buttons','textlinks','time','party','stream'].includes(op))return rpcModal(uid,draft,op);
    if(['connect','publish','stop','unlink','refresh','confirm','cancel','resetclock'].includes(op)){
      try{
        if(op==='connect'){
          const url=await oauthLink(env,uid);
          return render('home','Autorize apenas se concordar com as permissões do Discord. Não compartilhe o link.',url);
        }
        if(op==='confirm')return render('home','Desvincular revoga a autorização e encerra a renovação.',undefined,true);
        if(op==='cancel'||op==='refresh')return render('home','Painel atualizado.');
        if(op==='resetclock'){
          const result=await rpcControl(env,uid,'publish',draft,true);
          return render('time',result);
        }
        return render('home',await rpcControl(env,uid,op as 'publish'|'stop'|'unlink',draft));
      }catch(e){return render(pageFor(op),rpcError(e));}
    }
    const v=i.data?.values?.[0]??'';
    if(op==='page')return Object.hasOwn(sections,v)?render(v as Page):reply('Categoria inválida.');
    if(op==='clock'){draft.clock=!draft.clock;draft.timer=draft.clock?'elapsed':'none';}
    else if(op==='type'&&Object.hasOwn(kinds,v))draft.type=v;
    else if(op==='display'&&Object.hasOwn(displays,v))draft.display=v;
    else if(op==='timer'&&Object.hasOwn(timers,v)){draft.timer=v;draft.clock=v!=='none';}
    else if(op==='clearlarge'){draft.image='';draft.largeText='';draft.largeUrl='';}
    else if(op==='clearsmall'){draft.smallImage='';draft.smallText='';draft.smallUrl='';}
    else return reply('Ação inválida.');
    await save(env,uid,draft);return render(pageFor(op),'Modelo salvo. Publique para aplicar.');
  }
  if(i.type===5){
    const entries=i.data?.components?.flatMap(r=>[...(r.component?[r.component]:[]),...(r.components??[])])??[];
    const value=(name:string,max=128)=>clean(entries.find(x=>x.custom_id===name)?.value,max);
    const link=(name:string,max=256)=>{const v=value(name,max);if(v&&!validRpcUrl(v,max))throw Error('Use um link HTTP ou HTTPS válido.');return v;};
    try{
      if(op==='texts_submit'){
        const name=value('name');if(!name)throw Error('Informe o nome da atividade.');
        draft.name=name;draft.details=value('details');draft.state=value('state');
      }else if(op==='large_submit'||op==='small_submit'){
        const status=await rpcStatus(env,uid);if(!status.available||!status.connected)throw Error('Vincule sua conta antes de anexar imagens.');
        const id=(entries.find(x=>x.custom_id==='file') as {values?:string[]}|undefined)?.values?.[0];
        const resolved=(i.data as {resolved?:{attachments?:Record<string,RpcAttachment>}}|undefined)?.resolved?.attachments;
        if(!id||!resolved?.[id])throw Error('Anexe uma imagem diretamente no formulário.');
        const url=await storeRpcImage(env,uid,resolved[id]);
        if(op==='large_submit'){draft.image=url;draft.largeText=value('largeText');}
        else{draft.smallImage=url;draft.smallText=value('smallText');}
      }else if(op==='imageText_submit'){
        draft.largeText=value('largeText');draft.smallText=value('smallText');draft.largeUrl=link('largeUrl');draft.smallUrl=link('smallUrl');
      }else if(op==='buttons_submit'){
        const b1=value('button1',32),b2=value('button2',32),u1=link('button1Url'),u2=link('button2Url');
        if(!!b1!==!!u1||!!b2!==!!u2)throw Error('Cada botão precisa de título e link.');
        draft.button1=b1;draft.button1Url=u1;draft.button2=b2;draft.button2Url=u2;
      }else if(op==='textlinks_submit'){draft.detailsUrl=link('detailsUrl');draft.stateUrl=link('stateUrl');}
      else if(op==='stream_submit'){draft.streamUrl=link('streamUrl',512);}
      else if(op==='time_submit'){draft.offset=number(value('offset'),5256000);draft.duration=number(value('duration'),525600);draft.startAt=parseDate(value('date'));}
      else if(op==='party_submit'){const a=number(value('partyCurrent'),10000),b=number(value('partyMax'),10000);if((a||b)&&(!a||a>b))throw Error('Informe um grupo válido.');draft.partyCurrent=a;draft.partyMax=b;}
      else return reply('Abra o novo painel /rpc para editar.');
      await save(env,uid,draft);return render(pageFor(op),'Modelo salvo. Publique para aplicar.');
    }catch(e){return render(pageFor(op),e instanceof Error&&e.message.length<150?e.message:'Não foi possível salvar. Tente novamente.');}
  }
  return reply('Ação inválida.');
}
