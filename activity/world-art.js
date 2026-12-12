// Original vector art, isometric projection and animated avatars.
const W=960,H=610,S=36,T=18,OX=480,OY=112;
const skins=['#f8d4b7','#d6a07a','#b77953','#885039','#59372c'];
const hairs=['#25202c','#6d4435','#d3aa62','#a35b4e','#353b50'];
const shirts=['#d9d6ce','#333c54','#d58c9c','#a998ed','#8ccbb3','#e9bb6b'];
const pants=['#343746','#777b8b','#c7ad91','#78856c'];
const shade=(c,k)=>{const v=parseInt(c.slice(1),16);return '#'+[v>>16,(v>>8)&255,v&255].map(n=>Math.max(0,Math.min(255,Math.round(n*k))).toString(16).padStart(2,'0')).join('')};
const point=(x,y,z=0)=>[OX+(x-y)*S,OY+(x+y)*T-z];
function poly(g,p,c,stroke){g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=c;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=.7;g.stroke()}}
function box(g,x,y,w,d,h,c,z=0){const a=point(x,y,z),b=point(x+w,y,z),q=point(x+w,y+d,z),e=point(x,y+d,z);const top=[a,b,q,e].map(([a,b])=>[a,b-h]);poly(g,[b,q,top[2],top[1]],shade(c,.78));poly(g,[q,e,top[3],top[2]],shade(c,.61));poly(g,top,c,shade(c,.85))}
function ellipse(g,x,y,rx,ry,c){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=c;g.fill()}
function rounded(g,x,y,w,h,r,c){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()}
function line(g,x1,y1,x2,y2,width,c){g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.lineWidth=width;g.lineCap='round';g.strokeStyle=c;g.stroke()}
function plant(g,x,y,big=false){const [a,b]=point(x+.5,y+.5);ellipse(g,a,b,19,8,'#131b2340');box(g,x+.22,y+.22,.56,.56,big?24:15,'#b87859');const base=b-(big?24:15),k=big?1.6:1;for(let i=0;i<7;i++){const angle=i*2.4,dx=Math.cos(angle)*15*k,dy=-15*k-Math.abs(Math.sin(angle))*16*k;line(g,a,base,a+dx,base+dy,2,'#427b59');g.save();g.translate(a+dx,base+dy);g.rotate(angle);ellipse(g,0,0,6*k,12*k,i%2?'#75a87a':'#4a805d');g.restore()}}
function furniture(g,item,x,y,t){if(item==='planter'){box(g,x+.08,y+.08,.84,.84,12,'#a59582');for(const [dx,dy] of [[.25,.25],[.7,.25],[.5,.7]]){const [a,b]=point(x+dx,y+dy,12);line(g,a,b,a,b-15,2,'#4f715d');ellipse(g,a,b-12,6,10,'#70916d');ellipse(g,a+5,b-15,4,7,'#9bab77')}return}
if(item==='streetlight'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,12,5,'#243a3d55');box(g,x+.34,y+.34,.32,.32,7,'#7a8179');line(g,a,b-5,a,b-82,4,'#394c4e');line(g,a,b-82,a+13,b-88,3,'#394c4e');rounded(g,a+4,b-93,20,8,3,'#607c7d');const light=g.createRadialGradient(a+14,b-88,1,a+14,b-88,44);light.addColorStop(0,'#ffe4a654');light.addColorStop(1,'#ffe4a600');g.fillStyle=light;g.fillRect(a-30,b-132,88,88);rounded(g,a+8,b-86,12,3,1,'#f4d8a0');return}
if(item==='kiosk'){box(g,x+.03,y+.03,.94,.94,50,'#a68c78');box(g,x+.05,y+.05,.9,.9,5,'#ead7b5',50);box(g,x+.08,y+.76,.84,.12,29,'#705d58',18);box(g,x+.09,y+.87,.82,.08,5,'#cfb49a',30);for(let i=0;i<5;i++)box(g,x+i*.18,y+.05,.18,.95,3,i%2?'#f0dfbd':'#b2847e',61);return}
if(item==='coffee-machine'){box(g,x+.04,y+.15,.92,.75,26,'#bfb2a4');box(g,x+.14,y+.25,.72,.55,21,'#777d82',26);box(g,x+.24,y+.32,.52,.38,5,'#d5d0c2',47);const[a,b]=point(x+.55,y+.85,35);rounded(g,a-11,b-8,19,14,3,'#4b555c');rounded(g,a-6,b-3,8,6,2,'#ede5d6');return}
if(item==='dj'){box(g,x+.04,y+.05,.92,.9,43,'#5c5974');box(g,x+.04,y+.05,.92,.9,5,'#282b40',43);for(const dx of [.25,.68]){const[a,b]=point(x+dx,y+.5,49);ellipse(g,a,b,11,6,'#8886b2');ellipse(g,a,b,6,3,'#22263b');ellipse(g,a,b,2,1,'#d4c0ef')}const[a,b]=point(x+.5,y+.95,22);line(g,a-10,b,a+9,b-9,3,'#a6b5e0');return}
if(item==='plant')return plant(g,x,y,true);if(item==='rug'){const a=[point(x,y),point(x+1,y),point(x+1,y+1),point(x,y+1)];poly(g,a,'#8d7ba8');poly(g,[point(x+.12,y+.12),point(x+.88,y+.12),point(x+.88,y+.88),point(x+.12,y+.88)],'#b5a3c8');return}
if(item==='bed'){box(g,x,y,.9,.95,13,'#936f56');box(g,x+.05,y+.05,.8,.85,10,'#d9d9d0',13);box(g,x+.05,y+.4,.8,.5,5,'#a6a7cf',23);box(g,x+.1,y+.08,.68,.22,5,'#f2efe7',23);box(g,x,y,.9,.1,38,'#b2957b');return}
if(item==='sofa'||item==='chair'||item==='bench'){const c=item==='bench'?'#b58e65':item==='sofa'?'#a4b1ae':'#ad9dbd';box(g,x+.12,y+.12,.76,.75,15,c);box(g,x+.12,y+.12,.76,.19,37,c);box(g,x+.08,y+.12,.12,.75,24,c);box(g,x+.8,y+.12,.12,.75,24,c);return}
if(item==='desk'||item==='table'){for(const dx of [.15,.75])for(const dy of [.15,.75])box(g,x+dx,y+dy,.1,.1,25,'#816d5f');box(g,x+.07,y+.07,.86,.86,5,'#c6ac8b',25);if(item==='desk'){box(g,x+.23,y+.15,.52,.1,26,'#333d50',30);box(g,x+.25,y+.45,.48,.18,2,'#757b8e',30)}else{box(g,x+.42,y+.42,.14,.14,9,'#e1dcd1',30)}return}
if(item==='lamp'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,13,6,'#656572');line(g,a,b,a,b-66,3,'#bcaa86');const glow=g.createRadialGradient(a,b-57,1,a,b-57,55);glow.addColorStop(0,'#ffe4a64a');glow.addColorStop(1,'#ffe4a600');g.fillStyle=glow;g.fillRect(a-55,b-112,110,110);poly(g,[[a-12,b-77],[a+12,b-77],[a+21,b-52],[a-21,b-52]],'#e7c991');return}
if(item==='fountain'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,39,21,'#647f85');ellipse(g,a,b-6,36,19,'#bbc5bd');ellipse(g,a,b-8,29,15,'#5194a7');ellipse(g,a,b-8,23,11,'#76b4c0');for(let i=0;i<5;i++){const q=t/450+i*1.4;ellipse(g,a+Math.sin(q)*13,b-15-Math.abs(Math.cos(q))*19,2,4,'#bde2df')}return}
if(item==='counter'){box(g,x,y,.95,.95,37,'#bd9d82');box(g,x,y,.95,.95,5,'#e0d7c8',37);box(g,x+.22,y+.25,.5,.3,18,'#44505a',42);return}
if(item==='speaker'){box(g,x+.15,y+.15,.7,.7,55,'#424052');const[a,b]=point(x+.5,y+.85,32);ellipse(g,a,b,8,8,'#242333');ellipse(g,a,b,4,4,'#a898d2');return}
if(item==='tree'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,32,13,'#203c3955');line(g,a,b,a,b-55,10,'#80614e');for(const [dx,dy,r] of [[-22,-65,24],[20,-68,27],[0,-92,29],[0,-57,25]]){ellipse(g,a+dx,b+dy,r,r*.9,'#49745e');ellipse(g,a+dx-4,b+dy-7,r*.82,r*.67,'#69957a')}return}}
function avatar(g,p,x,y,t,walking=false,label=true){let[a,b]=point(x+.5,y+.5);const skin=skins[p.skin]||skins[1],hair=hairs[p.hair]||hairs[0],shirt=shirts[p.shirt]||shirts[0],pant=pants[p.pants]||pants[0];const dance=p.emote==='dance',sit=p.emote==='sit';const bob=walking?Math.abs(Math.sin(t/90))*3:dance?Math.sin(t/120)*5:Math.sin(t/550)*.7;b-=bob+(sit?-8:0);ellipse(g,a,b+4+bob,15,6,'#15192855');const step=walking?Math.sin(t/95)*5:0;
line(g,a-6,b-23,a-7-step,b-5,9,pant);line(g,a+6,b-23,a+7+step,b-5,9,shade(pant,.85));rounded(g,a-13-step,b-8,11,7,3,'#eeede4');rounded(g,a+2+step,b-8,11,7,3,'#eeede4');
const arm=dance?Math.sin(t/110)*10:walking?step:0;line(g,a-10,b-43,a-17,b-27-arm,7,shirt);line(g,a+10,b-43,a+17,b-27+(p.emote==='wave'?-21:arm),7,shirt);ellipse(g,a-17,b-26-arm,3.7,4.3,skin);ellipse(g,a+17,b-26+(p.emote==='wave'?-21:arm),3.7,4.3,skin);
rounded(g,a-13,b-47,26,26,7,shirt);line(g,a-8,b-25,a+8,b-25,2,shade(shirt,.82));rounded(g,a-5,b-51,10,9,3,skin);ellipse(g,a,b-61,15,17,skin);ellipse(g,a-14,b-60,3.5,5,skin);ellipse(g,a+14,b-60,3.5,5,skin);g.save();g.beginPath();g.ellipse(a,b-63,16,17,0,0,Math.PI*2);g.clip();if(p.hair===3){rounded(g,a-16,b-80,32,17,7,hair)}else if(p.hair===4){for(let i=0;i<5;i++)ellipse(g,a-12+i*6,b-75+(i%2)*3,7,9,hair)}else{ellipse(g,a-3,b-76,19,12,hair);ellipse(g,a-13,b-68,5,10,hair);ellipse(g,a+13,b-69,5,8,hair)}g.restore();const blink=t%3700>3560;ellipse(g,a-5,b-61,1.6,blink?.5:2.3,'#2d2632');ellipse(g,a+5,b-61,1.6,blink?.5:2.3,'#2d2632');line(g,a-2,b-54,a+2,b-54,1.2,'#a46d60');
if(label){g.font='600 12px system-ui';const name=String(p.name||'').slice(0,22),w=g.measureText(name).width+16;rounded(g,a-w/2,b-99,w,20,7,'#141923db');g.fillStyle='#f6f4ee';g.textAlign='center';g.fillText(name,a,b-85)}}
const props={plaza:[['tree',0,0],['tree',9,0],['tree',0,9],['tree',9,9],['fountain',4,4],['bench',2,4],['bench',7,4],['plant',2,1],['plant',7,1],['plant',2,8],['plant',7,8],['streetlight',3,2],['streetlight',6,7],['planter',1,6],['planter',8,3],['kiosk',8,1]],cafe:[['counter',0,1],['counter',1,1],['coffee-machine',2,1],['table',4,2],['chair',4,3],['table',7,2],['chair',7,3],['sofa',1,6],['table',4,7],['chair',4,8],['plant',0,0],['plant',9,0],['lamp',9,8]],club:[['speaker',0,0],['speaker',9,0],['dj',4,0],['counter',2,0],['counter',3,0],['sofa',0,5],['sofa',9,5],['lamp',1,8],['lamp',8,8],['plant',0,9],['plant',9,9]]};
function background(g,kind,t){
 const outdoors=kind==='plaza',club=kind==='club';
 const sky=g.createLinearGradient(0,0,0,H);
 sky.addColorStop(0,outdoors?'#8aa3a6':club?'#3a3456':'#6a7381');
 sky.addColorStop(.48,outdoors?'#48696b':club?'#22263a':'#3e4d58');sky.addColorStop(1,'#17242b');
 g.fillStyle=sky;g.fillRect(0,0,W,H);
 if(outdoors){const sun=g.createRadialGradient(730,20,5,730,20,290);sun.addColorStop(0,'#f4d9b566');sun.addColorStop(1,'#f4d9b500');g.fillStyle=sun;g.fillRect(0,0,W,H);for(let n=0;n<25;n++){const x=n*43-12,h=35+(n*37%75),y=125-h;rounded(g,x,y,37,h+40,3,n%2?'#56757899':'#6c8b8a99');for(let z=0;z<3;z++)for(let q=0;q<3;q++)if(y+12+q*13<125)rounded(g,x+5+z*10,y+9+q*13,4,6,1,'#c1c9ae44')}}
 const shadow=g.createRadialGradient(480,350,80,480,350,430);shadow.addColorStop(0,'#0f1e2b8a');shadow.addColorStop(1,'#0f1e2b00');g.fillStyle=shadow;g.fillRect(0,0,W,H);
 const base=outdoors?'#7f9887':club?'#635c75':'#ac9984';box(g,0,0,10,10,28,shade(base,.8),-28);
 for(let y=0;y<10;y++)for(let x=0;x<10;x++){
  const path=outdoors&&(x===4||x===5||y===4||y===5);
  let tile=outdoors?(path?['#c8c6b2','#bec1b0','#d0cdb9'][(x+y)%3]:['#91aa86','#89a480','#96b08a'][(x*7+y*3)%3]):club?(x>2&&x<8&&y>2&&y<8?((x+y+Math.floor(t/2000))%2?'#81739f':'#746d94'):'#59566b'):['#c9b59e','#bea88f','#ccb89f'][(x+y*3)%3];
  const corners=[point(x,y),point(x+1,y),point(x+1,y+1),point(x,y+1)];
  poly(g,corners,tile,shade(tile,.9));
  if(path){line(g,...point(x+.5,y),...point(x+.5,y+1),.65,'#979e9155');line(g,...point(x,y+.5),...point(x+1,y+.5),.65,'#979e9155')}
  else if(outdoors){for(let k=0;k<3;k++){const[a,b]=point(x+.15+((k*17+x*3)%7)/10,y+.15+((k*3+y*2)%7)/10);line(g,a,b,a-1,b-3,1,'#597d5a55')}}
  else if(!club){for(let k=1;k<4;k++)line(g,...point(x+k*.25,y+.05),...point(x+k*.25,y+.95),.5,'#977d6355')}
 }
 if(!outdoors){const wall=club?'#655674':kind==='cafe'?'#c2ae9e':'#c3c1b4';
 const right=[point(0,0),point(10,0),point(10,0,110),point(0,0,110)],left=[point(0,0),point(0,10),point(0,10,110),point(0,0,110)];
 poly(g,right,wall);poly(g,left,shade(wall,.81));
 for(let x=0;x<10;x++){line(g,...point(x,0,7),...point(x+1,0,7),5,shade(wall,.66));line(g,...point(x,0,109),...point(x+1,0,109),5,shade(wall,1.1));line(g,...point(0,x,7),...point(0,x+1,7),5,shade(wall,.62));line(g,...point(0,x,109),...point(0,x+1,109),5,shade(wall,.98))}
 for(let x=1;x<9;x+=3){const pane=[point(x,0,25),point(x+2,0,25),point(x+2,0,88),point(x,0,88)];poly(g,pane,'#434f58');poly(g,[point(x+.09,0,29),point(x+1.91,0,29),point(x+1.91,0,84),point(x+.09,0,84)],club?'#626a99':'#8eaeb6');line(g,...point(x+1,0,29),...point(x+1,0,84),2,'#d5c8b4');line(g,...point(x+.09,0,56),...point(x+1.91,0,56),2,'#d5c8b4');poly(g,[point(x+.16,0,80),point(x+.42,0,80),point(x+1.6,0,31),point(x+1.33,0,31)],'#f7e7c929')}
 for(let y=1;y<9;y+=3){const fill=club?'#a392cf':kind==='cafe'?'#987964':'#8c998f';poly(g,[point(0,y,35),point(0,y+1.6,35),point(0,y+1.6,77),point(0,y,77)],shade(wall,.53));poly(g,[point(0,y+.08,39),point(0,y+1.52,39),point(0,y+1.52,73),point(0,y+.08,73)],fill)}
 }
}
function scenery(g,kind,t,decor=[]){
 background(g,kind,t);
 const list=kind==='home'?decor.map(p=>[p.item,p.x,p.y]):props[kind]||[];
 for(const [item,x,y] of [...list].sort((a,b)=>a[1]+a[2]-b[1]-b[2]))furniture(g,item,x,y,t);
}
export function drawRoomPreview(canvas,kind){canvas.width=480;canvas.height=305;const g=canvas.getContext('2d');g.scale(.5,.5);scenery(g,kind,800)}
export function makeWorldCanvas(canvas,get,onTile,onPlayer){const g=canvas.getContext('2d');let frame,active=true,last=0;const floor=document.createElement('canvas');floor.width=W;floor.height=H;const fg=floor.getContext('2d');let floorKey='';const visuals=new Map();let hit=[];canvas.width=W;canvas.height=H;function render(t){if(!active)return;const data=get(),kind=data.room?.kind||'plaza';const key=kind+(kind==='club'?Math.floor(t/2000):'');if(key!==floorKey){background(fg,kind,t);floorKey=key}g.drawImage(floor,0,0);const dt=Math.min(50,t-last||16);last=t;const items=(kind==='home'?(data.room?.decor||[]).map(p=>[p.item,p.x,p.y]):props[kind]||[]).map(([item,x,y])=>({item,x,y}));const seen=new Set();for(const p of data.players||[]){seen.add(p.uid);let v=visuals.get(p.uid);if(!v){v={x:p.x,y:p.y};visuals.set(p.uid,v)}const distance=Math.hypot(p.x-v.x,p.y-v.y),speed=Math.min(1,dt/Math.max(100,distance*105));v.x+=(p.x-v.x)*speed;v.y+=(p.y-v.y)*speed;if(distance<.025){v.x=p.x;v.y=p.y}items.push({p,x:v.x,y:v.y,walking:distance>.06})}for(const id of visuals.keys())if(!seen.has(id))visuals.delete(id);items.sort((a,b)=>a.x+a.y-b.x-b.y);hit=[];for(const o of items){if(o.p){avatar(g,o.p,o.x,o.y,t,o.walking);const[a,b]=point(o.x+.5,o.y+.5);hit.push({p:o.p,x:a,y:b})}else furniture(g,o.item,o.x,o.y,t)}frame=requestAnimationFrame(render)}
function click(e){const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left)*W/r.width,b=(e.clientY-r.top)*H/r.height;for(const h of [...hit].reverse())if(Math.abs(a-h.x)<18&&b<h.y-16&&b>h.y-95){onPlayer(h.p);return}const x=Math.floor(((a-OX)/S+(b-OY)/T)/2),y=Math.floor(((b-OY)/T-(a-OX)/S)/2);if(x>=0&&x<10&&y>=0&&y<10)onTile(x,y)}
canvas.addEventListener('click',click);frame=requestAnimationFrame(render);return()=>{active=false;cancelAnimationFrame(frame);canvas.removeEventListener('click',click)}}
export function drawAvatar(canvas,p){const g=canvas.getContext('2d');canvas.width=120;canvas.height=120;g.clearRect(0,0,120,120);g.save();g.translate(60-OX,105-OY-T);avatar(g,p,0,0,0,false,false);g.restore()}
export function drawItem(canvas,item){const g=canvas.getContext('2d');canvas.width=120;canvas.height=100;g.clearRect(0,0,120,100);g.save();g.translate(60-OX,78-OY-T);furniture(g,item,0,0,0);g.restore()}
