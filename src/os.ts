import {account,start,daily,collectionPage} from './storage.ts';
import {button,rows,stringSelect,message,V2} from './ui.ts';
import {getTheme,setTheme,THEMES,stock,mint,figures,figureCount,listed,figure,listFigure,cancelFigure,buyFigure,definition,type Figure,type Theme} from './os-store.ts';
import type {Env,Interaction} from './types.ts';
const origin='https://futstancy.likeparaopeixe.workers.dev';
const money=(n:number)=>n.toLocaleString('pt-BR')+' coins';
const text=(content:string)=>({type:10,content});
const media=(urls:string[])=>({type:12,items:urls.map(url=>({media:{url}}))});
const sep=()=>({type:14,divider:true,spacing:1});
const action=(uid:string,op:string)=>'os:'+uid+':'+op;
const b=(uid:string,op:string,label:string,style=2,disabled=false)=>button(label,action(uid,op),style,disabled);
const home=(uid:string)=>b(uid,'home','⌂ Início',2);
const art=(key:string,serial=0)=>origin+'/art/os-figure.png?edition='+key+'&serial='+serial;
const serial=(r:Figure)=>'#'+String(r.serial).padStart(3,'0')+'/'+(definition(r.edition)?.cap??'?');
const name=(r:Figure)=>(definition(r.edition)?.name??r.edition)+' '+serial(r);
function panel(title:string,body:string,theme:Theme,controls:object[],images:string[]=[]){
 return {type:4,data:{flags:V2,allowed_mentions:{parse:[]},components:[{type:17,accent_color:THEMES[theme].color,components:[
 text('-# GAMESTANCY OS  /  '+THEMES[theme].name.toUpperCase()+'\n## '+title),
 ...(images.length?[media(images)]:[]),text(body),sep(),...controls,
 ]},text('-# GAMESTANCY  •  Seu universo digital')]}};
}
type Launch=(i:Interaction,env:Env)=>Promise<object>;
const screens=[['bank','Carteira','Saldo e recompensa diária'],['football','Futebol','Time, pacotes e partidas'],['album','Álbum','Suas cartas de jogadores'],['market','Mercado','Transferências de jogadores'],['arena','Arena','Ranking dos clubes'],['universe','Universe','Colecionáveis numerados'],['settings','Ajustes','Personalize seu sistema'],['rpc','RPC Studio','Personalize sua atividade']];
const allowedLaunch=new Set(['perfil','time','pacote','colecao','mercado','ranking','obter']);
async function render(env:Env,uid:string,page:string,notice='',offset=0){
 const theme=await getTheme(env.DB,uid),me=await account(env.DB,uid);
 const note=notice?notice+'\n\n':'';
 if(!me)return panel('Bem-vindo ao OS',note+'Crie seu clube para liberar a carteira, o futebol e o universo de colecionáveis. Você começa com 1.500 coins e 11 cartas.',theme,rows([b(uid,'start','Criar meu clube',1)]));
 if(page==='home'){
  const [n,album]=await Promise.all([figureCount(env.DB,uid),collectionPage(env.DB,uid,0)]);
  return panel('Sua tela inicial',note+'**Carteira**  '+money(me.coins)+'   ·   **Álbum**  '+album.total+' cartas\n**Universe**  '+n+' figuras   ·   **Arena**  '+me.wins+' vitórias\n-# Escolha um aplicativo. Seu progresso é real e sincronizado.',theme,[stringSelect(action(uid,'app'),'Abrir aplicativo',screens.map(([value,label,description])=>({value,label,description}))),...rows([b(uid,'bank','Carteira'),b(uid,'universe','Universe',1),b(uid,'settings','Ajustes')])],[origin+'/art/os-phone.png?theme='+theme]);
 }
 if(page==='bank')return panel('Carteira',note+'## '+money(me.coins)+'\n**Recompensa diária:** '+(me.last_daily_ms&&Date.now()<me.last_daily_ms+72000000?'Disponível <t:'+Math.ceil((me.last_daily_ms+72000000)/1000)+':R>':'350 coins disponíveis')+'\n-# Mesma carteira usada pelo futebol e pelo Universe.',theme,rows([b(uid,'daily','Resgatar recompensa',3),home(uid)]));
 if(page==='football')return panel('Futebol',note+'Gerencie seu clube sem digitar novos comandos.',theme,rows([b(uid,'launch:perfil','Meu perfil'),b(uid,'launch:time','Meu time'),b(uid,'launch:pacote','Pacotes'),b(uid,'launch:obter','Carta grátis',3),home(uid)]));
 if(page==='settings')return panel('Ajustes',note+'**Tema atual:** '+THEMES[theme].name+'\nO tema muda a tela inicial e os painéis do sistema.',theme,[stringSelect(action(uid,'theme'),'Escolher tema',Object.entries(THEMES).map(([value,t])=>({value,label:t.name,default:value===theme}))),...rows([home(uid)])],[origin+'/art/os-phone.png?theme='+theme]);
 if(page==='universe')return panel('Universe',note+'**FOUNDERS SERIES · 01**\nFiguras originais, numeradas e com tiragem limitada. Compre diretamente, mantenha na coleção ou revenda para outros membros.\n-# Sem sorteio ou dinheiro real; tudo em coins.',theme,rows([b(uid,'drop','Ver lançamento',1),b(uid,'inventory','Minha coleção'),b(uid,'bazaar','Mercado'),home(uid)]),['orbit','miso','noir'].map(x=>art(x)));
 if(page==='drop'){
  const data=await stock(env.DB);
  return panel('Founders / Drop 01',note+data.map(e=>'**'+e.name+'**  ·  '+e.rarity+'\n'+money(e.price)+'  |  '+(e.cap-e.sold)+' de '+e.cap+' disponíveis').join('\n\n')+'\n-# Uma unidade por edição enquanto possuir uma. Escolha para conferir antes de comprar.',theme,[stringSelect(action(uid,'edition'),'Selecionar figura',data.map(e=>({value:e.key,label:e.name,description:money(e.price)+' · '+(e.cap-e.sold)+' restantes'}))),...rows([b(uid,'universe','Voltar'),home(uid)])],data.map(e=>art(e.key)));
 }
 if(page==='inventory'||page==='bazaar'){
  const entries=page==='inventory'?await figures(env.DB,uid,offset):await listed(env.DB,offset);
  const body=note+(entries.length?entries.map(r=>'**'+name(r)+'**'+(r.price?'  ·  '+money(r.price):'  ·  na coleção')).join('\n'):'Nenhuma figura nesta página.');
  const controls=entries.length?[stringSelect(action(uid,'figure'),'Ver certificado e ações',entries.map(r=>({value:r.id,label:name(r),description:r.price?money(r.price):'Na coleção'})))]:[];
  controls.push(...rows([b(uid,page+':'+Math.max(0,offset-1),'Anterior',2,offset===0),b(uid,page+':'+(offset+1),'Próxima',2,entries.length<8),b(uid,'universe','Voltar'),home(uid)]));
  return panel(page==='inventory'?'Minha coleção':'Mercado Universe',body+'\n-# Página '+(offset+1),theme,controls,[]);
 }
 return panel('Gamestancy OS','Aplicativo indisponível.',theme,rows([home(uid)]));
}
async function editionPanel(env:Env,uid:string,key:string){
 const e=(await stock(env.DB)).find(x=>x.key===key);if(!e)return message('Edição inválida.',true);
 const theme=await getTheme(env.DB,uid);
 return panel(e.name+' / '+e.tag,'**'+e.rarity+'** · '+(e.cap-e.sold)+' de '+e.cap+' disponíveis\n**Preço fixo:** '+money(e.price)+'\nAo confirmar, a unidade será registrada no seu inventário com número de série único.',theme,rows([b(uid,'mint:'+key,'Confirmar compra',3,e.sold>=e.cap),b(uid,'drop','Voltar'),home(uid)]),[art(key)]);
}
async function figurePanel(env:Env,uid:string,id:string){
 const r=await figure(env.DB,id);if(!r)return message('Figura indisponível.',true);
 const e=definition(r.edition);if(!e)return message('Edição inválida.',true);
 const own=r.owner_id===uid;
 if(!own&&!r.price)return message('Esta figura não está anunciada.',true);
 const theme=await getTheme(env.DB,uid);
 const buttons=own?(r.price?[b(uid,'cancel:'+id,'Retirar anúncio',4)]:[b(uid,'sell:'+id,'Anunciar figura',1)]):[b(uid,'buy:'+id+':'+r.listing_id,'Comprar por '+money(r.price!),3)];
 return panel('Certificado digital', '**'+name(r)+'**  ·  '+e.rarity+'\n**Proprietário:** <@'+r.owner_id+'>\n**Edição:** '+e.tag+'\n'+(r.price?'**Preço anunciado:** '+money(r.price):'**Estado:** na coleção')+'\n-# Certificado associado ao registro real no banco.',theme,rows([...buttons,b(uid,own?'inventory':'bazaar','Voltar'),home(uid)]),[art(e.key,r.serial)]);
}
export async function handleOs(i:Interaction,env:Env,uid:string,launch:Launch):Promise<object>{
 if(!i.guild_id)return message('Abra o Gamestancy OS em um servidor.',true);
 if(i.type===2)return render(env,uid,'home');
 const [,owner,op,...args]=(i.data?.custom_id??'').split(':');
 if(owner!==uid)return message('Este dispositivo pertence a outro membro. Abra seu próprio /os.',true);
 if(op==='start'){await start(env.DB,uid);return render(env,uid,'home','Clube pronto!');}
 if(!await account(env.DB,uid))return render(env,uid,'home');
 if(op==='app'){
  const app=i.data?.values?.[0]??'';
  if(app==='album'||app==='market'||app==='arena'||app==='rpc')return openExisting(app==='album'?'colecao':app==='market'?'mercado':app==='arena'?'ranking':'rpc',i,env,uid,launch);
  return render(env,uid,app);
 }
 if(op==='launch'&&allowedLaunch.has(args[0]))return openExisting(args[0],i,env,uid,launch);
 if(op==='daily'){const d=await daily(env.DB,uid);return render(env,uid,'bank',d.ok?'✅ +350 coins adicionados.':'Recompensa ainda indisponível.');}
 if(op==='theme'){const ok=await setTheme(env.DB,uid,i.data?.values?.[0]??'');return render(env,uid,'settings',ok?'Tema aplicado.':'Tema inválido.');}
 if(op==='edition')return editionPanel(env,uid,i.data?.values?.[0]??'');
 if(op==='mint'){const ok=await mint(env.DB,uid,args[0],i.id);return render(env,uid,'inventory',ok?'✅ Figura adicionada à coleção.':'Compra não realizada: saldo, estoque ou edição já possuída.');}
 if(op==='figure')return figurePanel(env,uid,i.data?.values?.[0]??'');
 if(op==='sell'&&i.type===3){
  const r=await figure(env.DB,args[0]);if(!r||r.owner_id!==uid||r.price)return message('Figura indisponível para venda.',true);
  return {type:9,data:{custom_id:action(uid,'price:'+r.id),title:'Anunciar colecionável',components:[{type:18,label:'Preço em coins',description:'100 a 200.000 · taxa de venda de 5%.',component:{type:4,custom_id:'price',style:1,required:true,min_length:3,max_length:6}}]}};
 }
 if(op==='price'&&i.type===5){
  const value=i.data?.components?.flatMap(r=>[...(r.component?[r.component]:[]),...(r.components??[])]).find(r=>r.custom_id==='price')?.value??'';
  if(!/^\d{3,6}$/.test(value)||!await listFigure(env.DB,uid,args[0],Number(value)))return message('Não foi possível anunciar. Confira o preço e a propriedade.',true);
  return render(env,uid,'inventory','✅ Anúncio publicado.');
 }
 if(op==='cancel'){const ok=await cancelFigure(env.DB,uid,args[0]);return render(env,uid,'inventory',ok?'Anúncio retirado.':'Anúncio indisponível.');}
 if(op==='buy'){const ok=await buyFigure(env.DB,uid,args[0],args[1]);return render(env,uid,ok?'inventory':'bazaar',ok?'✅ Compra concluída.':'Anúncio alterado, indisponível ou saldo insuficiente.');}
 const offset=Math.max(0,Math.min(100,Math.trunc(Number(args[0])||0)));
 return render(env,uid,op,'',offset);
}
async function openExisting(app:string,i:Interaction,env:Env,uid:string,launch:Launch){
 const result=await launch({...i,type:2,data:app==='rpc'?{name:'rpc'}:{name:'fut',options:[{name:app,type:1}]}},env) as {type:number;data?:{flags?:number;components?:object[]}};
 // Existing panels remain intact; append a native home control on entry.
 if(result.type===4&&result.data?.components&&!(Number(result.data.flags)&64)){
  result.data.components.push(...rows([home(uid)]));
 }
 return result;
}
