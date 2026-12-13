import {mountWorld} from './world.js';
import {DiscordSDK} from '@discord/embedded-app-sdk';
const root=document.getElementById('app');
const proxy='/.proxy';
let session='',user=null,state=null,screen='home',tab='drops',page=0,busy=false,notice='';
const themes={midnight:'#b6a5ff',mint:'#65e3b4',rose:'#e5a0b8',amber:'#e4b66a'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n??0).toLocaleString('pt-BR');
const button=(label,op,extra='',primary=false,disabled=false)=>'<button class="'+(primary?'primary':'')+'" data-op="'+esc(op)+'" '+extra+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
const art=(edition,serial=0)=>proxy+'/art/os-figure.png?edition='+encodeURIComponent(edition)+'&serial='+encodeURIComponent(serial);
const figureName=r=>state.drops.find(e=>e.key===r.edition)?.name||r.edition;
const serial=r=>'#'+String(r.serial).padStart(3,'0')+'/'+(state.drops.find(e=>e.key===r.edition)?.cap||'?');
const img=(url,alt)=>'<img loading="lazy" src="'+esc(url)+'" alt="'+esc(alt)+'">';
const icons={
world:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 4 5 14 0 18-5-4-5-14 0-18"/>',
social:'<path d="M4 4h16v12H9l-5 5zM8 8h8m-8 4h5"/>',
style:'<path d="m8 3-5 4 3 5 3-2v11h6V10l3 2 3-5-5-4-4 3z"/>',
arcade:'<path d="M6 8h12l3 10-4 2-4-4h-2l-4 4-4-2zM7 11v5m-2-2h4m7-2h1m1 3h1"/>',
home:'<path d="m3 10 9-7 9 7v10H3z"/><path d="M9 20v-7h6v7"/>',
bank:'<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 9h18m-6 5h3"/>',
football:'<circle cx="12" cy="12" r="9"/><path d="m12 7 5 4-2 6H9l-2-6zm0-4v4m9 3-4 1m-2 6 3 3m-9-3-3 3M3 10l4 1"/>',
album:'<rect x="4" y="3" width="13" height="18" rx="2"/><path d="M17 6h3v15M7 15l3-3 4 4M9 8h.1"/>',
universe:'<path d="M12 2 15 9l7 3-7 3-3 7-3-7-7-3 7-3z"/><path d="m19 2 1 3 3 1"/>',
market:'<path d="M4 8h16l-4-4m4 12H4l4 4"/>',
arena:'<path d="M7 3h10v6a5 5 0 0 1-10 0zm0 2H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 2v5m-5 2h10"/>',
settings:'<circle cx="12" cy="12" r="3"/><path d="m9 3-1 3-3 1-2 3 2 2-1 4 3 2 3-1 2 4 3-1 1-3 3-1 2-3-2-2 1-4-3-2-3 1-2-4z"/>',
pack:'<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M5 7h14M5 17h14m-7-7 2 2-2 2-2-2z"/>',
coin:'<circle cx="12" cy="12" r="9"/><path d="m12 7 5 5-5 5-5-5z"/>'
};
const icon=k=>'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[k]||icons.home)+'</svg>';
const glyph=k=>'<span class="glyph">'+icon(k)+'</span>';
const apps=[['bank','Carteira','Saldo e recompensas'],['football','Futebol','Gerencie seu clube'],['album','Álbum','Explore suas cartas'],['universe','Universe','Figuras colecionáveis'],['market','Mercado','Negocie com a comunidade'],['arena','Arena','Ranking dos clubes'],['settings','Ajustes','Personalize sua experiência']];
const empty=(name,desc,action='')=>'<div class="empty"><h3>'+esc(name)+'</h3><p>'+esc(desc)+'</p>'+action+'</div>';
const cardArt=r=>r.art?'<img class="card-art" loading="lazy" src="'+esc(proxy+'/activity/card-art?src='+encodeURIComponent(r.art))+'" alt="'+esc(r.player?.name||r.player_key)+'">':'';
const playerCard=(r,extra='')=>tile(cardArt(r)+'<h3>'+esc(r.player?.name||r.player_key)+'</h3><p>'+esc(r.player?.pos||r.tier||'')+' · '+esc(r.player?.ovr??'—')+' OVR</p>'+extra);
const dailyReady=()=>!(state.me.last_daily_ms&&Date.now()<state.me.last_daily_ms+72000000);
const dailyLabel=()=>dailyReady()?'Disponível agora':'Próxima em '+Math.max(1,Math.ceil((state.me.last_daily_ms+72000000-Date.now())/3600000))+'h';
const statTile=(name,n,k)=>tile('<div class="club-stat"><div><div class="muted">'+esc(name)+'</div><div class="stat">'+fmt(n)+'</div></div>'+glyph(k)+'</div>');
async function api(path,body){
 const res=await fetch(proxy+'/activity/'+path,{method:'POST',headers:{'content-type':'application/json',...(session?{authorization:'Bearer '+session}:{})},body:JSON.stringify(body)});
 const data=await res.json();if(!res.ok)throw Error(data.error||'Serviço indisponível.');return data;
}
async function refresh(){state=await api('state',{page});}
function confirmPurchase(cost){return new Promise(resolve=>{const dialog=document.createElement('dialog');dialog.style.cssText='border:1px solid #48465d;border-radius:20px;background:#222436;color:#fff;padding:24px;max-width:90vw';dialog.innerHTML='<h2>Confirmar compra</h2><p>Valor: '+fmt(cost)+' coins</p><div class="row"><button id="purchase-no">Cancelar</button><button class="primary" id="purchase-yes">Confirmar</button></div>';document.body.append(dialog);const finish=v=>{dialog.remove();resolve(v);};dialog.querySelector('#purchase-no').onclick=()=>finish(false);dialog.querySelector('#purchase-yes').onclick=()=>finish(true);dialog.addEventListener('cancel',e=>{e.preventDefault();finish(false);});dialog.showModal();});}
function tile(content){return '<article class="tile">'+content+'</article>'}
function grid(html){return '<div class="grid">'+html+'</div>'}
function title(s){return '<h2 class="title">'+esc(s)+'</h2>'}
function nav(){
 const links=[['home','Início'],['world','Mundo'],['social','Social'],['style','Estilo'],['arcade','Arcade'],...apps.map(([k,n])=>[k,n])];
 return '<nav class="nav" aria-label="Navegação"><div class="nav-brand"><span class="mark">G.</span> Gamestancy</div><div class="nav-label">ESPAÇO DE JOGO</div>'+links.map(([k,n])=>'<button class="'+(screen===k?'active ':'')+(['bank','album','arena'].includes(k)?'desktop-only':'')+'" data-op="'+(['world','social','style','arcade'].includes(k)?'world':'nav')+'" data-page="'+k+'"'+(screen===k?' aria-current="page"':'')+'>'+icon(k)+'<span>'+n+'</span></button>').join('')+'<div class="nav-footer">GAMESTANCY OS · ONLINE</div></nav>';
}
function home(){
 const featured=state.drops.find(e=>e.cap>e.sold);
 const portal=(k,title,desc,tag)=>'<button class="portal portal-'+k+'" data-op="world" data-page="'+k+'"><div class="portal-visual">'+icon(k)+'</div><div class="portal-copy"><small>'+tag+'</small><h3>'+title+'</h3><p>'+desc+'</p></div><span class="portal-arrow">↗</span></button>';
 return '<section class="os-welcome"><div><span class="brand">SEU ESPAÇO NO DISCORD</span><h1>E aí, '+esc(user?.name||'jogador')+'<span>.</span></h1><p>Explore, jogue, colecione e encontre sua galera.</p></div><button class="primary" data-op="world" data-page="world">'+icon('world')+' Entrar no mundo</button></section>'+
 '<div class="os-portals">'+portal('world','World','Encontre pessoas e explore os espaços.','EXPLORE')+portal('social','Social','Posts, conversas e eventos da comunidade.','CONECTE-SE')+portal('style','Style Studio','Crie seu look e mostre sua personalidade.','SEU ESTILO')+portal('arcade','Arcade','Desafios, rankings e recompensas.','JOGUE')+'</div>'+
 '<div class="os-section-head"><h2>Sua jornada</h2><span>Dados da sua conta</span></div>'+grid(statTile('Coins',state.me.coins,'coin')+statTile('Cartas',state.cards.total,'album')+statTile('Colecionáveis',state.amount,'universe')+statTile('Vitórias',state.me.wins,'arena'))+
 '<div class="os-section-head"><h2>Continue jogando</h2></div><div class="feature-grid">'+tile(glyph('bank')+'<span class="pill">RECOMPENSA DIÁRIA</span><h3>350 coins</h3><p class="'+(dailyReady()?'daily-ready':'muted')+'">'+esc(dailyLabel())+'</p>'+button(dailyReady()?'Resgatar agora':'Abrir carteira',dailyReady()?'daily':'nav',dailyReady()?'':'data-page="bank"',dailyReady()))+tile(glyph('universe')+'<span class="pill">UNIVERSE</span><h3>'+esc(featured?.name||'Founders Series')+'</h3><p>'+(featured?fmt(featured.cap-featured.sold)+' unidades disponíveis':'Explore as edições')+'</p>'+button('Ver coleção','nav','data-page="universe"'))+'</div>'+
 '<div class="os-section-head"><h2>Todos os aplicativos</h2></div><div class="grid app-grid">'+apps.map(([k,n,d])=>'<button class="app app-'+k+'" data-op="nav" data-page="'+k+'">'+glyph(k)+'<b>'+n+'</b><span class="muted">'+d+'</span></button>').join('')+'</div>';
}
function bank(){return '<section class="hero"><div class="brand">SALDO DISPONÍVEL</div><h1>'+fmt(state.me.coins)+' <span style="font-size:.45em">coins</span></h1><p>Seu saldo é compartilhado com o bot e todos os aplicativos.</p></section>'+title('Recompensas')+tile(glyph('coin')+'<h3>Recompensa diária · 350 coins</h3><p>'+esc(dailyLabel())+' · disponível a cada 20 horas.</p>'+button('Resgatar 350 coins','daily','',true,!dailyReady()))+title('Onde usar seus coins')+'<div class="grid app-grid">'+[['football','Pacotes de futebol'],['universe','Colecionáveis'],['market','Mercado de membros']].map(([k,n])=>'<button class="app" data-op="nav" data-page="'+k+'">'+glyph(k)+'<b>'+n+'</b></button>').join('')+'</div>';}
function football(){
 const games=Number(state.me.wins||0)+Number(state.me.draws||0)+Number(state.me.losses||0);
 return '<section class="hero"><div class="brand">CENTRAL DO CLUBE</div><h1>Seu elenco</h1><p>'+fmt(games)+' partidas registradas · '+fmt(state.cards.total)+' cartas na coleção</p><div class="row">'+button('Carta gratuita','claim','',true)+button('Melhor escalação','auto')+button('Meu álbum','nav','data-page="album"')+'</div></section>'+
 grid(statTile('Vitórias',state.me.wins,'arena')+statTile('Empates',state.me.draws,'football')+statTile('Derrotas',state.me.losses,'football'))+
 title('Equipe titular')+'<p class="section-note">'+state.team.length+' jogadores escalados</p><div class="grid card-grid">'+(state.team.map(r=>playerCard(r,'<span class="pill">VAGA '+esc(r.slot)+'</span>')).join('')||empty('Monte seu elenco','Use a melhor escalação para selecionar seus jogadores.'))+'</div>'+
 title('Loja de pacotes')+'<div class="grid">'+Object.entries(state.packs).map(([key,p])=>tile('<div class="pack-art" style="color:'+({comum:'#b9bdc9',prata:'#d4dce8',ouro:'#eac36a',icone:'#a0d8f6',lendario:'#ee9e61',eclipse:'#af9af5'}[key]||'var(--accent)')+'">'+icon('pack')+'</div><h3>'+esc(p.label)+'</h3><p>'+esc(p.description||'Pacote de jogadores')+'</p><strong>'+fmt(p.cost)+' coins</strong>'+button('Abrir pacote','pack','data-key="'+esc(key)+'" data-cost="'+p.cost+'"',true,state.me.coins<p.cost))).join('')+'</div>';
}
function pagination(count){return '<div class="row">'+button('Anterior','page','data-delta="-1"',false,page===0)+button('Próxima','page','data-delta="1"',false,count<8)+'<span class="muted">Página '+(page+1)+'</span></div>';}
function album(){return '<section class="hero"><div class="brand">COLEÇÃO DE FUTEBOL</div><h1>Meu álbum</h1><p>'+fmt(state.cards.total)+' cartas · '+fmt(state.cards.discovered)+' atletas descobertos</p></section><div class="grid card-grid">'+(state.cards.cards.map(r=>playerCard(r,'<span class="pill">'+esc(r.tier)+'</span>')).join('')||empty('Nenhuma carta ainda','Abra um pacote ou resgate sua carta gratuita.',button('Ir para futebol','nav','data-page="football"',true)))+'</div>'+pagination(state.cards.cards.length);}
function universe(){
 const tabs='<div class="tabs">'+button('Lançamento','tab','data-tab="drops"',tab==='drops')+button('Minha coleção','tab','data-tab="inventory"',tab==='inventory')+'</div>';
 if(tab==='inventory'){
  return title('Minha coleção')+tabs+grid(state.inventory.map(r=>tile(img(art(r.edition,r.serial),figureName(r))+'<h3>'+esc(figureName(r))+'</h3><p>'+esc(serial(r))+' · Certificado digital</p>'+(r.price?'<p>Anunciado: '+fmt(r.price)+' coins</p>'+button('Retirar anúncio','cancel','data-id="'+esc(r.id)+'"'):'<input type="number" min="100" max="200000" inputmode="numeric" placeholder="Preço em coins" aria-label="Preço" id="price-'+esc(r.id)+'">'+button('Anunciar','list','data-id="'+esc(r.id)+'"',true)))).join('')||empty('Sua coleção está vazia','Explore os lançamentos e adquira sua primeira figura.',button('Ver lançamentos','tab','data-tab="drops"',true)))+pagination(state.inventory.length);
 }
 return '<section class="hero"><div class="brand">UNIVERSE · DROP 01</div><h1>Founders Series</h1><p>Figuras numeradas, com estoque limitado e propriedade registrada.</p></section>'+tabs+grid(state.drops.map(e=>tile(img(art(e.key),e.name)+'<h3>'+esc(e.name)+'</h3><p>'+esc(e.rarity)+' · '+(e.cap-e.sold)+' / '+e.cap+' restantes</p><p>'+fmt(e.price)+' coins</p>'+button('Comprar figura','mint','data-key="'+esc(e.key)+'" data-cost="'+e.price+'"',true,e.sold>=e.cap||state.me.coins<e.price))).join(''));
}
function market(){
 return title('Mercado Universe')+'<p class="muted">Troque colecionáveis com outros membros · taxa de venda de 5%.</p>'+grid(state.market.map(r=>tile(img(art(r.edition,r.serial),figureName(r))+'<h3>'+esc(figureName(r))+'</h3><p>'+esc(serial(r))+' · '+fmt(r.price)+' coins</p>'+button(r.owner_id===user.id?'Seu anúncio':'Comprar','buy','data-id="'+esc(r.id)+'" data-listing="'+esc(r.listing_id)+'" data-cost="'+r.price+'"',true,r.owner_id===user.id||state.me.coins<r.price))).join('')||empty('Nenhum anúncio disponível','Anuncie suas figuras pela coleção do Universe.',button('Minha coleção','nav','data-page="universe"')))+pagination(state.market.length)+title('Transferências de futebol')+grid(state.footballMarket.map(r=>playerCard(r,'<p>'+esc(r.tier)+' · '+fmt(r.price)+' coins</p>'+button('Contratar','football-buy','data-id="'+esc(r.id)+'" data-cost="'+r.price+'"',true,r.seller_id===user.id||state.me.coins<r.price))).join('')||'<p class="muted">Nenhuma carta anunciada.</p>');
}
function arena(){return '<section class="hero"><div class="brand">ARENA / CLASSIFICAÇÃO</div><h1>O topo é seu objetivo.</h1><p>Veja os melhores clubes pela pontuação acumulada nas partidas.</p></section>'+title('Ranking de clubes')+(state.top.map((r,i)=>'<article class="tile rank-row"><div class="rank-num">'+String(i+1).padStart(2,'0')+'</div><div><strong>'+(r.id===user.id?'Você':'Clube '+esc(r.id.slice(-5)))+'</strong><p class="muted">'+fmt(r.wins)+' vitórias · '+fmt(r.draws)+' empates</p></div><div><strong>'+fmt(r.wins*3+r.draws)+'</strong><div class="muted">PTS</div></div></article>').join('')||empty('Ranking vazio','As classificações aparecem após as partidas.'));}
function settings(){const names={midnight:'Meia-noite',mint:'Menta',rose:'Rosé',amber:'Âmbar'};return '<section class="hero"><div class="brand">SEU ESTILO</div><h1>Personalização</h1><p>Escolha seu tema. Ele é salvo na sua conta Gamestancy.</p></section>'+title('Temas do sistema')+grid(Object.entries(themes).map(([k,c])=>'<button class="theme '+(state.theme===k?'selected':'')+'" data-op="theme" data-key="'+k+'"><span class="theme-dot" style="background:'+c+'"></span>'+esc(names[k]||k)+(state.theme===k?' ✓':'')+'</button>').join(''));}

function render(){
 document.body.style.setProperty('--accent',themes[state?.theme]||themes.midnight);
 if(!state?.me){root.innerHTML='<main class="boot"><span class="mark">G.</span><h1>Seu universo começa aqui</h1><p>Crie seu clube e receba 1.500 coins e 11 cartas.</p>'+button('Criar clube','start','',true)+'</main>';return;}
 const views={home,bank,football,album,universe,market,arena,settings};
 root.innerHTML='<main class="shell os-shell'+(busy?' busy':'')+'"><header><div class="header-left"><div class="avatar">'+esc((user?.name||"G").slice(0,1).toUpperCase())+'</div><div><div class="brand">GAMESTANCY OS</div><div class="header-name">'+esc(user?.name||"Jogador")+'</div></div></div><button data-op="world" data-page="world" class="os-world-link">'+icon("world")+' Mundo</button><button class="wallet" data-op="nav" data-page="bank">'+icon("coin")+' '+fmt(state.me.coins)+'</button></header>'+(notice?'<div class="notice" role="status">'+esc(notice)+'</div>':'')+(views[screen]||home)()+nav()+'</main>';
}
root.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement)e.target.hidden=true;},true);
root.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-op]');if(!el||busy||el.disabled)return;
 const op=el.dataset.op;
 if(op==='world'){await showWorld(el.dataset.page||'world');return;}
 if(op==='nav'){screen=el.dataset.page;tab='drops';page=0;}
 else if(op==='tab'){tab=el.dataset.tab;page=0;}
 else if(op==='page'){page=Math.max(0,page+Number(el.dataset.delta));}
 const navigation=['nav','tab','page'].includes(op);
 let body={op};
 if(!navigation){
  if(['mint','buy','pack','football-buy'].includes(op)&&!await confirmPurchase(el.dataset.cost))return;
  if(op==='mint'){body.edition=el.dataset.key;body.request=crypto.randomUUID();}
  if(op==='theme')body.theme=el.dataset.key;
  if(op==='pack')body.pack=el.dataset.key;
  if(el.dataset.id)body.id=el.dataset.id;
  if(el.dataset.listing)body.listing=el.dataset.listing;
  if(op==='list'){body.price=Number(document.getElementById('price-'+el.dataset.id)?.value);if(!Number.isInteger(body.price)||body.price<100||body.price>200000){notice='Preço entre 100 e 200.000 coins.';render();return;}}
 }
 busy=true;notice='';el.disabled=true;
 try{if(!navigation){await api('action',body);notice='Operação concluída.';}await refresh();}catch(err){notice=err.message;try{await refresh();}catch{}}
 finally{busy=false;render();}
});
async function showWorld(destination='world'){
 root.innerHTML='<main class="boot"><span class="mark">G.</span><h1>Gamestancy World</h1><p>Entrando na cidade...</p></main>';
 try{await mountWorld(root,api,user,()=>{screen='home';notice='';refresh().then(render).catch(e=>{root.textContent=e.message;});},room=>new WebSocket((location.protocol==='https:'?'wss:':'ws:')+'//'+location.host+proxy+'/activity/live?room='+encodeURIComponent(room),['gw-v1',session]),destination);}
 catch(e){root.innerHTML='<main class="boot"><span class="mark">G.</span><h1>Gamestancy World</h1><p>'+esc(e.message||'Não foi possível entrar no mundo.')+'</p><button data-op="world" class="primary">Tentar novamente</button><button id="legacy-fallback">Abrir futebol e OS</button></main>';document.getElementById('legacy-fallback').onclick=()=>refresh().then(render).catch(err=>{root.textContent=err.message;});}
}
async function boot(){
 try{
  if(!new URLSearchParams(location.search).has('frame_id'))throw Error('Abra pelo menu de Atividades do Discord.');
  const config=await (await fetch(proxy+'/activity/config')).json();
  if(!config.clientId)throw Error('Aplicativo ainda não configurado.');
  const sdk=new DiscordSDK(config.clientId);await sdk.ready();
  const {code}=await sdk.commands.authorize({client_id:config.clientId,response_type:'code',state:crypto.randomUUID(),prompt:'none',scope:['identify']});
  const auth=await api('token',{code});
  await sdk.commands.authenticate({access_token:auth.access_token});
  session=auth.session;user=auth.user;await refresh();if(state?.me)render();else await showWorld();
 }catch(err){root.innerHTML='<main class="boot"><span class="mark">G.</span><h1>Gamestancy OS</h1><p>'+esc(err.message||'Não foi possível conectar.')+'</p><button id="retry">Tentar novamente</button></main>';document.getElementById('retry').onclick=()=>location.reload();}
}
boot();
