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
const apps=[['bank','◈','Carteira','Saldo e recompensas'],['football','⚽','Futebol','Time, cartas e pacotes'],['album','▣','Álbum','Suas cartas'],['universe','✦','Universe','Colecionáveis exclusivos'],['market','↔','Mercado','Compre e venda'],['arena','♜','Arena','Classificação'],['settings','⚙','Ajustes','Personalize o OS']];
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
 return '<nav class="nav">'+[['home','⌂','Início'],['football','⚽','Futebol'],['universe','✦','Universe'],['market','↔','Mercado'],['settings','⚙','Ajustes']].map(([p,i,n])=>'<button class="'+(screen===p?'active':'')+'" data-op="nav" data-page="'+p+'"><span>'+i+'</span>'+n+'</button>').join('')+'</nav>';
}
function home(){
 return '<section class="hero"><div class="brand">SEU UNIVERSO DIGITAL</div><h1>Olá, '+esc(user?.name)+'!</h1><p class="muted">Seu clube, suas conquistas e sua coleção. Tudo conectado.</p><div class="row">'+button('Explorar Founders','nav','data-page="universe"',true)+'</div></section>'+
 grid(apps.map(([p,i,n,d])=>'<button class="app" data-op="nav" data-page="'+p+'"><span class="glyph">'+i+'</span>'+n+'<span class="muted">'+d+'</span></button>').join(''))+
 title('Seu progresso')+grid(tile('<div class="muted">Colecionáveis</div><div class="stat">'+fmt(state.amount)+'</div>')+tile('<div class="muted">Cartas</div><div class="stat">'+fmt(state.cards.total)+'</div>')+tile('<div class="muted">Vitórias</div><div class="stat">'+fmt(state.me.wins)+'</div>'));
}
function bank(){const ready=!(state.me.last_daily_ms&&Date.now()<state.me.last_daily_ms+72000000);return '<section class="hero"><div class="brand">CARTEIRA DIGITAL</div><h1>'+fmt(state.me.coins)+' coins</h1><p>Seu saldo compartilhado com o futebol e o Universe.</p></section>'+tile('<h3>Recompensa diária</h3><p>350 coins a cada 20 horas.</p>'+button(ready?'Resgatar 350 coins':'Ainda indisponível','daily','',true,!ready));}
function football(){
 return title('Seu clube')+grid(tile('<div class="muted">Vitórias</div><div class="stat">'+fmt(state.me.wins)+'</div>')+tile('<div class="muted">Empates</div><div class="stat">'+fmt(state.me.draws)+'</div>')+tile('<div class="muted">Derrotas</div><div class="stat">'+fmt(state.me.losses)+'</div>'))+
 '<div class="row">'+button('Carta gratuita','claim','',true)+button('Melhor escalação','auto')+button('Meu álbum','nav','data-page="album"')+'</div>'+title('Titulares')+grid(state.team.map(r=>tile('<div class="muted">Vaga '+r.slot+'</div><h3>'+esc(r.player?.name||r.player_key)+'</h3><p>'+esc(r.player?.pos)+' · '+esc(r.player?.ovr)+' OVR</p>')).join(''))+
 title('Pacotes')+grid(Object.entries(state.packs).map(([key,p])=>tile('<h3>'+esc(p.label)+'</h3><p>'+fmt(p.cost)+' coins</p>'+button('Abrir pacote','pack','data-key="'+esc(key)+'" data-cost="'+p.cost+'"',true,state.me.coins<p.cost))).join(''));
}
function pagination(count){return '<div class="row">'+button('Anterior','page','data-delta="-1"',false,page===0)+button('Próxima','page','data-delta="1"',false,count<8)+'<span class="muted">Página '+(page+1)+'</span></div>';}
function album(){return title('Álbum de jogadores')+'<p class="muted">'+fmt(state.cards.total)+' cartas · '+fmt(state.cards.discovered)+' atletas</p>'+grid(state.cards.cards.map(r=>tile('<h3>'+esc(r.player?.name||r.player_key)+'</h3><p>'+esc(r.tier)+' · '+esc(r.player?.ovr)+' OVR</p>')).join(''))+pagination(state.cards.cards.length);}
function universe(){
 const tabs='<div class="tabs">'+button('Lançamento','tab','data-tab="drops"',tab==='drops')+button('Minha coleção','tab','data-tab="inventory"',tab==='inventory')+'</div>';
 if(tab==='inventory'){
  return title('Minha coleção')+tabs+grid(state.inventory.map(r=>tile(img(art(r.edition,r.serial),figureName(r))+'<h3>'+esc(figureName(r))+'</h3><p>'+esc(serial(r))+' · Certificado digital</p>'+(r.price?'<p>Anunciado: '+fmt(r.price)+' coins</p>'+button('Retirar anúncio','cancel','data-id="'+esc(r.id)+'"'):'<input type="number" min="100" max="200000" inputmode="numeric" placeholder="Preço em coins" aria-label="Preço" id="price-'+esc(r.id)+'">'+button('Anunciar','list','data-id="'+esc(r.id)+'"',true)))).join('')||'<p class="muted">Sua coleção ainda está vazia.</p>')+pagination(state.inventory.length);
 }
 return '<section class="hero"><div class="brand">UNIVERSE · DROP 01</div><h1>Founders Series</h1><p>Figuras numeradas, com estoque limitado e propriedade registrada.</p></section>'+tabs+grid(state.drops.map(e=>tile(img(art(e.key),e.name)+'<h3>'+esc(e.name)+'</h3><p>'+esc(e.rarity)+' · '+(e.cap-e.sold)+' / '+e.cap+' restantes</p><p>'+fmt(e.price)+' coins</p>'+button('Comprar figura','mint','data-key="'+esc(e.key)+'" data-cost="'+e.price+'"',true,e.sold>=e.cap||state.me.coins<e.price))).join(''));
}
function market(){
 return title('Mercado Universe')+'<p class="muted">Troque colecionáveis com outros membros · taxa de venda de 5%.</p>'+grid(state.market.map(r=>tile(img(art(r.edition,r.serial),figureName(r))+'<h3>'+esc(figureName(r))+'</h3><p>'+esc(serial(r))+' · '+fmt(r.price)+' coins</p>'+button(r.owner_id===user.id?'Seu anúncio':'Comprar','buy','data-id="'+esc(r.id)+'" data-listing="'+esc(r.listing_id)+'" data-cost="'+r.price+'"',true,r.owner_id===user.id||state.me.coins<r.price))).join('')||'<p class="muted">Nenhum anúncio nesta página.</p>')+pagination(state.market.length)+title('Transferências de futebol')+grid(state.footballMarket.map(r=>tile('<h3>'+esc(r.player?.name||r.player_key)+'</h3><p>'+esc(r.tier)+' · '+fmt(r.price)+' coins</p>'+button('Contratar','football-buy','data-id="'+esc(r.id)+'" data-cost="'+r.price+'"',true,r.seller_id===user.id||state.me.coins<r.price))).join('')||'<p class="muted">Nenhuma carta anunciada.</p>');
}
function arena(){return title('Classificação dos clubes')+state.top.map((r,i)=>tile('<strong>'+(i+1)+'º · '+(r.id===user.id?'Você':'Clube '+esc(r.id.slice(-5)))+'</strong><p>'+fmt(r.wins*3+r.draws)+' pontos · '+fmt(r.wins)+' vitórias</p>')).join('');}
function settings(){return title('Personalização')+grid(Object.entries(themes).map(([k,c])=>'<button class="theme '+(state.theme===k?'selected':'')+'" data-op="theme" data-key="'+k+'"><span style="color:'+c+'">●</span> '+esc(k)+'</button>').join(''))+'<p class="muted">Seu tema é salvo no banco e também aparece no painel do bot.</p>';}
function render(){
 document.body.style.setProperty('--accent',themes[state?.theme]||themes.midnight);
 if(!state?.me){root.innerHTML='<main class="boot"><span class="mark">G.</span><h1>Seu universo começa aqui</h1><p>Crie seu clube e receba 1.500 coins e 11 cartas.</p>'+button('Criar clube','start','',true)+'</main>';return;}
 const views={home,bank,football,album,universe,market,arena,settings};
 root.innerHTML='<main class="shell'+(busy?' busy':'')+'"><header><div><div class="brand">GAMESTANCY OS</div><div class="muted">FOUNDERS EDITION</div></div><button class="wallet" data-op="nav" data-page="bank">◈ '+fmt(state.me.coins)+'</button></header>'+(notice?'<div class="notice" role="status">'+esc(notice)+'</div>':'')+(views[screen]||home)()+nav()+'</main>';
}
root.addEventListener('click',async e=>{
 const el=e.target.closest('button[data-op]');if(!el||busy||el.disabled)return;
 const op=el.dataset.op;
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
async function boot(){
 try{
  if(!new URLSearchParams(location.search).has('frame_id'))throw Error('Abra pelo menu de Atividades do Discord.');
  const config=await (await fetch(proxy+'/activity/config')).json();
  if(!config.clientId)throw Error('Aplicativo ainda não configurado.');
  const sdk=new DiscordSDK(config.clientId);await sdk.ready();
  const {code}=await sdk.commands.authorize({client_id:config.clientId,response_type:'code',state:crypto.randomUUID(),prompt:'none',scope:['identify']});
  const auth=await api('token',{code});
  await sdk.commands.authenticate({access_token:auth.access_token});
  session=auth.session;user=auth.user;await refresh();render();
 }catch(err){root.innerHTML='<main class="boot"><span class="mark">G.</span><h1>Gamestancy OS</h1><p>'+esc(err.message||'Não foi possível conectar.')+'</p><button id="retry">Tentar novamente</button></main>';document.getElementById('retry').onclick=()=>location.reload();}
}
boot();
