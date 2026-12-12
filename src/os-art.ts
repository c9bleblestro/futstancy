import {definition,THEMES,type Theme} from './os-store.ts';
import {font} from './squad-image.ts';
const t=(x:number,y:number,s:string,size=20,color='#f1efff',weight=400)=>'<text x="'+x+'" y="'+y+'" font-family="Lato" font-size="'+size+'" fill="'+color+'" font-weight="'+weight+'">'+s+'</text>';
const rr=(x:number,y:number,w:number,h:number,r:number,fill:string)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+r+'" fill="'+fill+'"/>';
const svg=(w:number,h:number,s:string)=>'<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="0 0 '+w+' '+h+'">'+s+'</svg>';
const paths=[
 '<rect x="-17" y="-13" width="34" height="26" rx="6"/><path d="M-17 -5H17 M9 4H15"/>',
 '<circle r="15"/><path d="M-14 -4H14 M-4 -14L8 12 M4 -14L-8 12"/>',
 '<rect x="-16" y="-15" width="32" height="30" rx="5"/><path d="M-9 -15V15 M-9 -4H16"/>',
 '<path d="M-17 -8H17L14 15H-14Z M-8 -8V-12Q0-23 8-12V-8"/>',
 '<path d="M-18 0Q-16-15 0-15T18 0Q16 15 0 15T-18 0 M-9 0H9 M0-9V9"/>',
 '<path d="M-15 0L0-15 15 0 0 15Z M-8 0H8"/>',
 '<circle r="14"/><circle r="5"/><path d="M0-21V-14 M0 14V21 M-21 0H-14 M14 0H21"/>',
 '<path d="M-15 -11H15V11H-15Z M-9 -3H9 M-9 3H4"/>',
];
export function phoneSvg(theme:Theme){
 const col='#'+THEMES[theme].color.toString(16).padStart(6,'0');
 let s=rr(0,0,640,620,40,'#0c0d16')+rr(10,10,620,600,36,'#161828')+'<defs><linearGradient id="wall" x2="1" y2="1"><stop stop-color="'+col+'" stop-opacity=".34"/><stop offset="1" stop-color="#151729"/></linearGradient></defs>'+rr(26,26,588,568,28,'url(#wall)');
 s+=rr(250,36,140,19,10,'#0b0c14')+t(51,55,'GAMESTANCY',15,'#e7e5fc',700)+t(505,55,'OS 01',14,col,700);
 s+=t(52,110,'Seu universo.',43,'#fff',700)+t(54,140,'Clube, coleção e conquistas em um só lugar.',17,'#c0c2d8');
 const apps=['Carteira','Futebol','Álbum','Mercado','Arena','Universe','Ajustes','RPC Studio'];
 const colors=[col,'#65d8b2','#c5b8ff','#efb979','#8bb8f6','#ecadc9','#b9baca','#99dfd5'];
 apps.forEach((name,i)=>{const x=52+(i%4)*140,y=183+Math.floor(i/4)*150;
 s+=rr(x,y,113,100,23,'#202236')+rr(x+1,y+1,111,98,22,colors[i]+'20')+'<g transform="translate('+(x+56)+' '+(y+48)+')" stroke="'+colors[i]+'" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" fill="none">'+paths[i]+'</g>'+t(x+4,y+125,name,16,'#eeedf8',700);});
 s+=rr(52,491,536,65,20,'#111320')+t(72,519,'FOUNDERS SERIES',13,col,700)+t(72,541,'Colecionáveis limitados • certificados digitais',16,'#dfdfeb')+rr(240,574,160,5,3,'#eeeef5');
 return svg(640,620,s);
}
export function figureSvg(key:string,serial=0){
 const e=definition(key);if(!e)return null;const c=e.color;
 const face=key==='miso'?'<path d="M169 154L151 90 225 120M301 154L319 90 245 120" fill="'+c+'" stroke="#272634" stroke-width="6"/>':key==='orbit'?'<path d="M235 105V79" stroke="'+c+'" stroke-width="8"/><circle cx="235" cy="72" r="11" fill="'+c+'"/>':'<path d="M175 132L190 77 235 115 281 77 296 132" fill="#41404a" stroke="'+c+'" stroke-width="3"/>';
 let s=rr(0,0,470,540,30,'#141621')+'<defs><radialGradient id="glow"><stop stop-color="'+c+'" stop-opacity=".38"/><stop offset="1" stop-color="#171822"/></radialGradient><linearGradient id="body" x2=".7" y2="1"><stop stop-color="'+c+'"/><stop offset="1" stop-color="#454353"/></linearGradient></defs>'+rr(16,16,438,508,22,'url(#glow)')+t(36,48,'GAMESTANCY  /  UNIVERSE',15,c,700)+t(36,76,e.tag.toUpperCase(),13,'#dad9e7');
 s+='<ellipse cx="235" cy="393" rx="110" ry="19" fill="#101119" opacity=".7"/><rect x="162" y="262" width="146" height="120" rx="51" fill="url(#body)"/><rect x="155" y="350" width="70" height="42" rx="18" fill="#30303d"/><rect x="245" y="350" width="70" height="42" rx="18" fill="#30303d"/>'+face+'<rect x="134" y="116" width="202" height="162" rx="73" fill="url(#body)" stroke="'+c+'" stroke-width="2"/><rect x="153" y="145" width="164" height="95" rx="44" fill="#242533"/><ellipse cx="196" cy="188" rx="13" ry="21" fill="'+c+'"/><ellipse cx="274" cy="188" rx="13" ry="21" fill="'+c+'"/><path d="M222 212Q235 225 248 212" stroke="'+c+'" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="235" cy="316" r="19" fill="#282a39" stroke="'+c+'" stroke-width="2"/><path d="M235 302L245 316 235 330 225 316Z" fill="'+c+'"/>';
 s+=t(36,448,e.name,42,'#fff',700)+t(36,477,e.rarity.toUpperCase()+'  ·  '+e.cap+' EXEMPLARES',16,c,700)+t(36,505,serial?'CERTIFICADO  #'+String(serial).padStart(3,'0')+' / '+e.cap:'EDIÇÃO LIMITADA',15,'#c7c8d6');
 return svg(470,540,s);
}
export async function renderOsArt(req:Request){
 const u=new URL(req.url);let art:string|null=null;
 if(u.pathname==='/art/os-phone.png'){
  const theme=u.searchParams.get('theme')??'midnight';
  art=phoneSvg(Object.hasOwn(THEMES,theme)?theme as Theme:'midnight');
 }else{
  const key=u.searchParams.get('edition')??'',e=definition(key),n=Number(u.searchParams.get('serial')??0);
  if(!e||!Number.isInteger(n)||n<0||n>e.cap)return new Response('Not found',{status:404});
  art=figureSvg(key,n);
 }
 if(!art)return new Response('Not found',{status:404});
 try{const [{Resvg},bytes]=await Promise.all([import('@cf-wasm/resvg/workerd'),font()]);
 const result=await Resvg.async(art,{fitTo:{mode:'original'},font:{fontBuffers:[bytes],loadSystemFonts:false,defaultFontFamily:'Lato'}});
 return new Response(result.render().asPng() as Uint8Array<ArrayBuffer>,{headers:{'content-type':'image/png','cache-control':'public,max-age=86400','x-content-type-options':'nosniff'}});
 }catch{return new Response('Art unavailable',{status:503});}
}
