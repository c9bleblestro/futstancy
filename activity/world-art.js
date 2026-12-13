// Original vector art, isometric projection and animated avatars.
const W=840,H=500,S=36,T=18,OX=420,OY=112;
const skins=['#f8d4b7','#d6a07a','#b77953','#885039','#59372c','#f0bfa5','#a06a4d','#744531'];
const hairs=['#25202c','#6d4435','#d3aa62','#a35b4e','#353b50','#28262c','#4d342b','#b89c73','#35292a','#221d26','#73483d','#42364d','#272c35','#c7b4a2','#9b5449','#242027'];
const shirts=['#d9d6ce','#333c54','#d58c9c','#a998ed','#8ccbb3','#e9bb6b','#292b36','#666d8e','#8ab0b1','#d5c0ad','#ab626b','#c0ac93','#e3a58d','#727989','#a7a3b2','#778a6d','#e3d7bd','#758c9b','#9e779c','#c6b5f5'];
const pants=['#343746','#777b8b','#c7ad91','#78856c','#607a9c','#b5ab99','#282c37','#354763','#d5bba0','#8094ad','#9d9da8','#867eaf'];
const shade=(c,k)=>{const v=parseInt(c.slice(1),16);return '#'+[v>>16,(v>>8)&255,v&255].map(n=>Math.max(0,Math.min(255,Math.round(n*k))).toString(16).padStart(2,'0')).join('')};
const point=(x,y,z=0)=>[OX+(x-y)*S,OY+(x+y)*T-z];
function poly(g,p,c,stroke){g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=c;g.fill();if(stroke){g.strokeStyle=stroke;g.lineWidth=.7;g.stroke()}}
function box(g,x,y,w,d,h,c,z=0){const a=point(x,y,z),b=point(x+w,y,z),q=point(x+w,y+d,z),e=point(x,y+d,z);const top=[a,b,q,e].map(([a,b])=>[a,b-h]);poly(g,[b,q,top[2],top[1]],shade(c,.78));poly(g,[q,e,top[3],top[2]],shade(c,.61));poly(g,top,c,shade(c,.85))}
function ellipse(g,x,y,rx,ry,c){g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=c;g.fill()}
function rounded(g,x,y,w,h,r,c){g.beginPath();g.roundRect(x,y,w,h,r);g.fillStyle=c;g.fill()}
function line(g,x1,y1,x2,y2,width,c){g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.lineWidth=width;g.lineCap='round';g.strokeStyle=c;g.stroke()}
function plant(g,x,y,big=false){const [a,b]=point(x+.5,y+.5);ellipse(g,a,b,19,8,'#131b2340');box(g,x+.22,y+.22,.56,.56,big?24:15,'#b87859');const base=b-(big?24:15),k=big?1.6:1;for(let i=0;i<7;i++){const angle=i*2.4,dx=Math.cos(angle)*15*k,dy=-15*k-Math.abs(Math.sin(angle))*16*k;line(g,a,base,a+dx,base+dy,2,'#427b59');g.save();g.translate(a+dx,base+dy);g.rotate(angle);ellipse(g,0,0,6*k,12*k,i%2?'#75a87a':'#4a805d');g.restore()}}
function furniture(g,item,x,y,t){if(item==='floorcushion'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,24,12,'#1a223333');ellipse(g,a,b-3,23,12,'#c6a6b7');ellipse(g,a,b-6,20,10,'#e1c2d0');line(g,a-13,b-5,a+13,b-5,1,'#b18ca2');return}
if(item==='nightstand'){box(g,x+.18,y+.17,.64,.66,27,'#ad9075');box(g,x+.14,y+.13,.72,.74,4,'#d4bfa0',27);const[a,b]=point(x+.5,y+.84,13);ellipse(g,a,b,2,2,'#e3c7a1');return}
if(item==='wardrobe'){box(g,x+.05,y+.12,.9,.7,78,'#b1a08d');const[a,b]=point(x+.5,y+.83,38);line(g,a+14,b-32,a+14,b+36,2,'#756959');ellipse(g,a+8,b-4,2,2,'#e3ca99');ellipse(g,a+20,b-10,2,2,'#e3ca99');box(g,x+.02,y+.09,.96,.76,4,'#d3c2aa',78);return}
if(item==='stool'){for(const dx of [.22,.68])for(const dy of [.22,.68])box(g,x+dx,y+dy,.08,.08,24,'#816950');const[a,b]=point(x+.5,y+.5,24);ellipse(g,a,b,20,10,'#9c815d');ellipse(g,a,b-4,20,10,'#cfaf83');return}
if(item==='vase'||item==='flower'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,12,6,'#252c3528');const cer=item==='vase'?'#a7b8aa':'#b89d92';ellipse(g,a,b-14,12,16,cer);ellipse(g,a,b-29,6,3,'#625c57');if(item==='flower'){for(let i=0;i<5;i++){const dx=(i-2)*5,dy=-41-(i%2)*8;line(g,a,b-28,a+dx,b+dy,2,'#61816b');for(let j=0;j<5;j++){const q=j*1.26;ellipse(g,a+dx+Math.cos(q)*3,b+dy+Math.sin(q)*3,3,3,['#e9b5b9','#f2d6ad'][i%2])}ellipse(g,a+dx,b+dy,2,2,'#c69968')}}return}
if(item==='bookpile'){for(let i=0;i<4;i++){const colors=['#8b9da7','#c4ad92','#ac8ca3','#78968b'];box(g,x+.19+i*.015,y+.2,.6,.45,4,colors[i],i*5)}return}
if(item==='laptop'||item==='pc'){box(g,x+.12,y+.12,.76,.74,26,'#b29980');box(g,x+.07,y+.07,.86,.84,4,'#d3c3aa',26);box(g,x+.18,y+.16,.63,.13,item==='pc'?33:22,'#404657',30);const[a,b]=point(x+.5,y+.31,item==='pc'?48:42);rounded(g,a-13,b-8,26,16,2,'#6d9aaf');line(g,a-8,b+3,a+7,b-3,1.5,'#b1d6d4');box(g,x+.2,y+.42,.6,.27,3,'#777a84',30);return}
if(item==='headphones'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,18,8,'#1b223344');g.beginPath();g.arc(a,b-18,14,Math.PI,0);g.strokeStyle='#767084';g.lineWidth=6;g.stroke();rounded(g,a-17,b-20,8,19,4,'#4e4b59');rounded(g,a+9,b-20,8,19,4,'#4e4b59');return}
if(item==='guitar'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,13,6,'#171b2833');g.save();g.translate(a,b-18);g.rotate(.3);rounded(g,-4,-52,8,48,3,'#866444');rounded(g,-6,-56,12,8,2,'#a68258');ellipse(g,0,0,13,15,'#bd8d5a');ellipse(g,0,-9,10,12,'#cc9a60');ellipse(g,0,-5,4,4,'#48372b');line(g,-2,-48,-2,7,1,'#e4d8bb');line(g,2,-48,2,7,1,'#e4d8bb');g.restore();return}
if(item==='piano'){box(g,x+.04,y+.08,.92,.8,34,'#615d65');box(g,x+.05,y+.09,.9,.28,26,'#78727b',34);box(g,x+.09,y+.39,.82,.4,4,'#e6dfd0',34);for(let i=0;i<7;i++){const [a,b]=point(x+.15+i*.1,y+.39,38);line(g,a,b,a-11,b+5,1,'#67636a')}for(let i=0;i<5;i++)box(g,x+.17+i*.14,y+.4,.045,.18,3,'#514f55',38);return}
if(item==='chest'){box(g,x+.08,y+.12,.84,.76,25,'#9a795d');box(g,x+.05,y+.08,.9,.84,7,'#c2a17a',25);const[a,b]=point(x+.5,y+.9,17);rounded(g,a-4,b-5,8,10,2,'#c1a265');return}
if(item==='bicycle'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,27,7,'#14233135');for(const dx of [-19,19]){g.beginPath();g.ellipse(a+dx,b-12,12,15,0,0,Math.PI*2);g.strokeStyle='#41484d';g.lineWidth=4;g.stroke();ellipse(g,a+dx,b-12,3,3,'#b8c1ba')}for(const [x1,y1,x2,y2] of [[-19,-12,0,-30],[0,-30,7,-12],[7,-12,-19,-12],[7,-12,19,-12],[19,-12,12,-36],[12,-36,-2,-36]])line(g,a+x1,b+y1,a+x2,b+y2,3,'#9cbbad');line(g,a-6,b-33,a+4,b-33,4,'#4d5154');return}
if(item==='ottoman'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,24,12,'#18293644');rounded(g,a-20,b-22,40,25,10,'#a49380');ellipse(g,a,b-21,20,10,'#ccb79f');return}
if(item==='beanlamp'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,12,6,'#bca68d');line(g,a,b-3,a,b-34,5,'#e3c5a5');ellipse(g,a,b-35,23,11,'#ad846e');ellipse(g,a,b-40,23,13,'#dcbfa2');const glow=g.createRadialGradient(a,b-34,2,a,b-34,39);glow.addColorStop(0,'#ffe8ae44');glow.addColorStop(1,'#ffe8ae00');g.fillStyle=glow;g.fillRect(a-39,b-73,78,78);return}
if(item==='cactus'){const[a,b]=point(x+.5,y+.5);box(g,x+.29,y+.29,.42,.42,13,'#bb8e70');rounded(g,a-7,b-45,14,34,6,'#659476');rounded(g,a-14,b-32,8,18,4,'#80a681');rounded(g,a+7,b-39,8,20,4,'#759a79');line(g,a,b-41,a,b-16,1,'#b0c6a3');return}
if(item==='artframe'){box(g,x+.13,y+.15,.74,.16,59,'#826e5f');const[a,b]=point(x+.5,y+.3,37);g.save();g.translate(a,b);g.rotate(-.37);rounded(g,-15,-19,30,38,2,'#d7c3a8');rounded(g,-12,-16,24,32,1,'#e4d5c0');ellipse(g,1,-7,8,6,'#b99ac1');ellipse(g,-5,5,7,9,'#9eb6a5');poly(g,[[5,-6],[10,12],[-1,10]],'#c28e7d');g.restore();return}
if(item==='bookshelf'){box(g,x+.08,y+.08,.84,.33,65,'#94735d');for(let j=0;j<3;j++){box(g,x+.12,y+.11,.76,.31,3,'#c8b096',14+j*20);for(let i=0;i<5;i++)box(g,x+.15+i*.14,y+.12,.1,.2,12,['#bb8d82','#718f89','#bba575','#8385a0','#d5c4a9'][(i+j)%5],17+j*20)}return}
if(item==='tv'){box(g,x+.05,y+.12,.9,.4,16,'#a5917e');box(g,x+.08,y+.16,.84,.11,41,'#383c46',16);const [a,b]=point(x+.5,y+.28,39);rounded(g,a-16,b-12,32,20,3,'#637a8d');line(g,a-13,b+4,a+10,b-9,2,'#91adb9');return}
if(item==='console'){box(g,x+.14,y+.12,.72,.7,52,'#6b637e');box(g,x+.13,y+.1,.74,.23,17,'#a098ba',52);const[a,b]=point(x+.48,y+.82,38);rounded(g,a-12,b-12,24,19,3,'#293f4a');rounded(g,a-8,b-9,16,13,2,'#96c4ac');ellipse(g,a+7,b+13,4,3,'#edb5a9');return}
if(item==='mirror'){box(g,x+.12,y+.14,.76,.24,71,'#b79b78');const[a,b]=point(x+.5,y+.35,45);g.save();g.translate(a,b);g.rotate(-.38);rounded(g,-14,-27,28,52,13,'#dfcdb3');rounded(g,-11,-24,22,46,10,'#a7c1cb');line(g,-6,12,6,-12,3,'#ecf1e8');g.restore();return}
if(item==='dresser'){box(g,x+.07,y+.1,.86,.7,35,'#b99d80');for(let j=0;j<3;j++){const[a,b]=point(x+.5,y+.81,8+j*10);line(g,a-11,b-5,a+10,b-15,1,'#866e56');ellipse(g,a,b-9,2,2,'#e6caa1')}box(g,x+.04,y+.07,.92,.76,4,'#d4b89a',35);return}
if(item==='record'){box(g,x+.1,y+.13,.8,.72,26,'#92755f');box(g,x+.08,y+.1,.84,.78,5,'#d2bca2',26);const[a,b]=point(x+.5,y+.5,32);ellipse(g,a,b,18,9,'#403d48');ellipse(g,a,b,13,6,'#56505e');ellipse(g,a,b,4,2,'#c7a1aa');line(g,a+13,b-8,a+2,b-3,2,'#eee2cb');return}
if(item==='aquarium'){box(g,x+.1,y+.1,.8,.78,16,'#697c80');box(g,x+.1,y+.1,.8,.78,32,'#7fadb6',16);box(g,x+.06,y+.06,.88,.88,4,'#c1cfc6',48);const[a,b]=point(x+.5,y+.83,30);for(let i=0;i<3;i++){const dx=Math.sin(t/900+i*2)*10;ellipse(g,a+dx,b-i*6,4,2,'#f2ca82');poly(g,[[a+dx-3,b-i*6],[a+dx-8,b-i*6-3],[a+dx-8,b-i*6+3]],'#dfad6f')}return}
if(item==='beanbag'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,24,12,'#1b263633');ellipse(g,a,b-11,24,17,'#aa91ba');ellipse(g,a-3,b-19,18,12,'#c6add3');line(g,a-12,b-7,a+12,b-7,1.4,'#886c9a');return}
if(item==='clock'){box(g,x+.3,y+.3,.4,.4,39,'#8d776b');const[a,b]=point(x+.5,y+.5,43);ellipse(g,a,b,14,14,'#dfccb0');ellipse(g,a,b,11,11,'#f4ead4');line(g,a,b,a,b-7,2,'#545361');line(g,a,b,a+5,b+2,2,'#545361');return}
if(item==='rack'){box(g,x+.15,y+.1,.7,.7,5,'#a08a72');const[a,b]=point(x+.5,y+.5);line(g,a-18,b-3,a-18,b-56,3,'#76685e');line(g,a+18,b-3,a+18,b-56,3,'#76685e');line(g,a-18,b-56,a+18,b-56,3,'#d3c1a5');for(let i=0;i<4;i++)rounded(g,a-16+i*8,b-48,11,26,3,['#bca3d3','#dfc4ae','#839e8c','#77788e'][i]);return}
if(item==='planter'){box(g,x+.08,y+.08,.84,.84,12,'#a59582');for(const [dx,dy] of [[.25,.25],[.7,.25],[.5,.7]]){const [a,b]=point(x+dx,y+dy,12);line(g,a,b,a,b-15,2,'#4f715d');ellipse(g,a,b-12,6,10,'#70916d');ellipse(g,a+5,b-15,4,7,'#9bab77')}return}
if(item==='streetlight'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,12,5,'#243a3d55');box(g,x+.34,y+.34,.32,.32,7,'#7a8179');line(g,a,b-5,a,b-82,4,'#394c4e');line(g,a,b-82,a+13,b-88,3,'#394c4e');rounded(g,a+4,b-93,20,8,3,'#607c7d');const light=g.createRadialGradient(a+14,b-88,1,a+14,b-88,44);light.addColorStop(0,'#ffe4a654');light.addColorStop(1,'#ffe4a600');g.fillStyle=light;g.fillRect(a-30,b-132,88,88);rounded(g,a+8,b-86,12,3,1,'#f4d8a0');return}
if(item==='kiosk'){box(g,x+.03,y+.03,.94,.94,50,'#a68c78');box(g,x+.05,y+.05,.9,.9,5,'#ead7b5',50);box(g,x+.08,y+.76,.84,.12,29,'#705d58',18);box(g,x+.09,y+.87,.82,.08,5,'#cfb49a',30);for(let i=0;i<5;i++)box(g,x+i*.18,y+.05,.18,.95,3,i%2?'#f0dfbd':'#b2847e',61);return}
if(item==='coffee-machine'){box(g,x+.04,y+.15,.92,.75,26,'#bfb2a4');box(g,x+.14,y+.25,.72,.55,21,'#777d82',26);box(g,x+.24,y+.32,.52,.38,5,'#d5d0c2',47);const[a,b]=point(x+.55,y+.85,35);rounded(g,a-11,b-8,19,14,3,'#4b555c');rounded(g,a-6,b-3,8,6,2,'#ede5d6');return}
if(item==='dj'){box(g,x+.04,y+.05,.92,.9,43,'#5c5974');box(g,x+.04,y+.05,.92,.9,5,'#282b40',43);for(const dx of [.25,.68]){const[a,b]=point(x+dx,y+.5,49);ellipse(g,a,b,11,6,'#8886b2');ellipse(g,a,b,6,3,'#22263b');ellipse(g,a,b,2,1,'#d4c0ef')}const[a,b]=point(x+.5,y+.95,22);line(g,a-10,b,a+9,b-9,3,'#a6b5e0');return}
if(item==='plant')return plant(g,x,y,true);if(item==='rug'){const a=[point(x,y),point(x+1,y),point(x+1,y+1),point(x,y+1)];poly(g,a,'#8d7ba8');poly(g,[point(x+.12,y+.12),point(x+.88,y+.12),point(x+.88,y+.88),point(x+.12,y+.88)],'#b5a3c8');return}
if(item==='bed'){box(g,x,y,.9,.95,13,'#936f56');box(g,x+.05,y+.05,.8,.85,10,'#d9d9d0',13);box(g,x+.05,y+.4,.8,.5,5,'#a6a7cf',23);box(g,x+.1,y+.08,.68,.22,5,'#f2efe7',23);box(g,x,y,.9,.1,38,'#b2957b');return}
if(item==='bench'){box(g,x+.15,y+.16,.1,.63,16,'#514f4a');box(g,x+.75,y+.16,.1,.63,16,'#514f4a');for(let i=0;i<5;i++)box(g,x+.1,y+.17+i*.115,.8,.095,4,i%2?'#bfa17a':'#cbb18b',16);for(let i=0;i<3;i++)box(g,x+.1,y+.12,.8,.09,6,'#bfa17a',25+i*7);box(g,x+.11,y+.1,.08,.08,35,'#575c57');box(g,x+.81,y+.1,.08,.08,35,'#575c57');return}
if(item==='sofa'||item==='chair'){const c=item==='bench'?'#b58e65':item==='sofa'?'#a4b1ae':'#ad9dbd';box(g,x+.12,y+.12,.76,.75,15,c);box(g,x+.12,y+.12,.76,.19,37,c);box(g,x+.08,y+.12,.12,.75,24,c);box(g,x+.8,y+.12,.12,.75,24,c);return}
if(item==='desk'||item==='table'){for(const dx of [.15,.75])for(const dy of [.15,.75])box(g,x+dx,y+dy,.1,.1,25,'#816d5f');box(g,x+.07,y+.07,.86,.86,5,'#c6ac8b',25);if(item==='desk'){box(g,x+.23,y+.15,.52,.1,26,'#333d50',30);box(g,x+.25,y+.45,.48,.18,2,'#757b8e',30)}else{box(g,x+.42,y+.42,.14,.14,9,'#e1dcd1',30)}return}
if(item==='lamp'){const[a,b]=point(x+.5,y+.5);ellipse(g,a,b,13,6,'#656572');line(g,a,b,a,b-66,3,'#bcaa86');const glow=g.createRadialGradient(a,b-57,1,a,b-57,55);glow.addColorStop(0,'#ffe4a64a');glow.addColorStop(1,'#ffe4a600');g.fillStyle=glow;g.fillRect(a-55,b-112,110,110);poly(g,[[a-12,b-77],[a+12,b-77],[a+21,b-52],[a-21,b-52]],'#e7c991');return}
if(item==='fountain'){const[a,b]=point(x+.5,y+.5);ellipse(g,a+4,b+5,42,22,'#253d3a45');ellipse(g,a,b,40,22,'#797b70');ellipse(g,a,b-5,40,22,'#c4c6b7');ellipse(g,a,b-7,35,18,'#e0dfca');ellipse(g,a,b-8,31,16,'#3b7882');const water=g.createLinearGradient(a,b-24,a,b+9);water.addColorStop(0,'#a4d6d0');water.addColorStop(.6,'#6eb7b7');water.addColorStop(1,'#4c929e');ellipse(g,a,b-9,29,14,water);for(let j=0;j<5;j++){const phase=(t/1800+j/5)%1;g.beginPath();g.ellipse(a,b-9,4+phase*24,2+phase*11,0,0,Math.PI*2);g.strokeStyle='rgba(230,250,239,'+(1-phase)*.6+')';g.lineWidth=1.2;g.stroke()}ellipse(g,a,b-8,9,5,'#8d9990');ellipse(g,a,b-14,6,9,'#d8d9c8');ellipse(g,a,b-21,9,4,'#d1d6c7');for(let j=0;j<7;j++){const q=(t/550+j*.63)%1,angle=j*2.4;const px=a+Math.cos(angle)*q*22,py=b-24-Math.sin(q*Math.PI)*24+Math.sin(angle)*q*6;ellipse(g,px,py,1.5,2.4,'#d7f8ef')}return}
if(item==='counter'){box(g,x,y,.95,.95,37,'#bd9d82');box(g,x,y,.95,.95,5,'#e0d7c8',37);box(g,x+.22,y+.25,.5,.3,18,'#44505a',42);return}
if(item==='speaker'){box(g,x+.15,y+.15,.7,.7,55,'#424052');const[a,b]=point(x+.5,y+.85,32);ellipse(g,a,b,8,8,'#242333');ellipse(g,a,b,4,4,'#a898d2');return}
if(item==='tree'){const[a,b]=point(x+.5,y+.5);ellipse(g,a+8,b+3,38,15,'#213e3650');line(g,a,b,a-2,b-62,10,'#725845');line(g,a-4,b-9,a-4,b-49,2,'#ac8b63');line(g,a,b-37,a+15,b-65,5,'#816747');line(g,a-1,b-46,a-19,b-66,5,'#816747');const leaves=[[-20,-57,18],[-31,-69,18],[-13,-82,22],[9,-87,20],[24,-69,23],[13,-55,20],[-8,-61,24],[0,-75,26]];for(let j=0;j<leaves.length;j++){const [dx,dy,r]=leaves[j];const grad=g.createRadialGradient(a+dx-6,b+dy-8,1,a+dx,b+dy,r);grad.addColorStop(0,['#8da66c','#88a77b','#9bb27b'][j%3]);grad.addColorStop(.65,['#73946a','#72956f','#7a9a65'][j%3]);grad.addColorStop(1,'#466a54');ellipse(g,a+dx,b+dy,r,r*.79,grad);for(let k=0;k<4;k++){const angle=(j*7+k*2.4);const lx=a+dx+Math.cos(angle)*r*.58,ly=b+dy+Math.sin(angle)*r*.44;g.save();g.translate(lx,ly);g.rotate(angle);ellipse(g,0,0,4.5,2.2,j%2?'#9ab47c88':'#b2c68a77');g.restore()}}return}}
function avatar(g,p,x,y,t,walking=false,label=true,dir=1,back=false){
 let[a,b]=point(x+.5,y+.5);const skin=skins[p.skin]||skins[1],hair=hairs[p.hair]||hairs[0],design=typeof p.design==='string'?JSON.parse(p.design):p.design,shirt=design?(['#24232d','#ece5d8','#a99bd5','#a2bfad','#c28c9c','#91a5c8','#b5936b','#59645c'][design.color]||shirts[0]):(shirts[p.shirt]||shirts[0]),pant=pants[p.pants]||pants[0],style=p.hair||0;
 const gear=typeof p.gear==='string'?JSON.parse(p.gear):p.gear||{},bodyType=gear.body||0,shoe=gear.shoes||0,acc=gear.accessory||0,expr=gear.expression||0;
 const dance=p.emote==='dance',sit=p.emote==='sit',bob=walking?Math.abs(Math.sin(t/90))*3:dance?Math.sin(t/120)*5:p.emote==='cheer'?Math.abs(Math.sin(t/140))*7:p.emote==='laugh'?Math.sin(t/100)*2:Math.sin(t/550)*.7;
 b-=bob+(sit?4:0);ellipse(g,a,b+4+bob,17,7,'#15192855');const step=walking?Math.sin(t/95)*5:0;
 // Clothing layers and highlights share the same silhouette across all animation states.
 const leg=shade(pant,.9),wide=[5,6,9,11].includes(p.pants)?13:10;line(g,a-6,b-23,a-7-step,b-5,wide,pant);line(g,a+6,b-23,a+7+step,b-5,wide,leg);if(p.pants===8){line(g,a-7-step,b-14,a-7-step,b-6,8,skin);line(g,a+7+step,b-14,a+7+step,b-6,8,skin)}if([5,11].includes(p.pants)){rounded(g,a-12,b-19,7,7,2,shade(pant,.8));rounded(g,a+5,b-19,7,7,2,shade(pant,.8))}if(p.pants===7){line(g,a-10,b-22,a-10-step,b-7,1.4,'#d2c9bb');line(g,a+10,b-22,a+10+step,b-7,1.4,'#d2c9bb')}
 for(const [dx,dy] of [[-7-step,0],[7+step,0]]){const sc=['#e5e1d9','#292832','#98a9bf','#ba8d83','#c7ac80','#85a88f','#c6b5f5','#a5a2a0','#7d6252','#e9c5b6'][shoe];rounded(g,a+dx-7,b-(shoe===8?14:9)+dy,14,shoe===8?13:8,4,sc);rounded(g,a+dx-7,b-3+dy,14,3,1,shade(sc,.7));if(shoe!==9)line(g,a+dx-3,b-7,a+dx+2,b-7,1,shade(sc,1.3))}
 const arm=p.emote==='cheer'?20:dance?Math.sin(t/110)*10:walking?step:0,raise=p.emote==='cheer'?-20:p.emote==='wave'?-21+Math.sin(t/120)*4:arm;
 line(g,a-10,b-43,a-17,b-27-arm,9,shade(shirt,.9));line(g,a+10,b-43,a+17,b-27+raise,9,shirt);ellipse(g,a-17,b-26-arm,4,4.7,skin);ellipse(g,a+17,b-26+raise,4,4.7,skin);
 const fabric=g.createLinearGradient(a-16,b-48,a+15,b-20);fabric.addColorStop(0,shade(shirt,1.08));fabric.addColorStop(1,shade(shirt,.79));
 rounded(g,a-(bodyType?11:14),b-47,bodyType?22:28,27,bodyType?9:7,fabric);line(g,a-10,b-23,a+10,b-23,2,shade(shirt,.74));rounded(g,a-5,b-51,10,9,3,shade(skin,.88));
 if(design?.base==='hoodie'||(!design&&[1,3,6,7,14,17].includes(p.shirt))){ellipse(g,a,b-44,10,5,shade(shirt,.76));line(g,a-4,b-42,a-5,b-34,1.3,'#d8d3cf');line(g,a+4,b-42,a+5,b-34,1.3,'#d8d3cf');rounded(g,a-7,b-31,14,7,3,shade(shirt,.86))}
 else if(design?.base==='varsity'||(!design&&[5,10,16,18,19].includes(p.shirt))){line(g,a,b-43,a,b-23,1.8,'#e9dfc8');for(let j=0;j<3;j++)ellipse(g,a+2,b-39+j*6,1,1,'#4b4656');rounded(g,a-10,b-39,6,6,2,'#f1e8d6')}
 else if(!design&&p.shirt===4){line(g,a-10,b-37,a+10,b-37,2,shade(shirt,.7));rounded(g,a-9,b-34,6,5,1,'#ece7db')}
 else{line(g,a-4,b-44,a+4,b-44,1.8,shade(shirt,.75));rounded(g,a+5,b-37,5,4,1,shade(shirt,.83))}
 if(!design&&p.shirt===9){for(let j=0;j<4;j++)line(g,a-11,b-39+j*5,a+11,b-39+j*5,1.7,shade(shirt,.65))}if(!design&&p.shirt===11){for(let j=0;j<5;j++)line(g,a-9+j*4,b-39,a-9+j*4,b-25,1,shade(shirt,.85))}if(!design&&[13,15].includes(p.shirt)){line(g,a,b-42,a,b-24,2,shade(shirt,.6));rounded(g,a-10,b-36,7,7,1,shade(shirt,1.15));rounded(g,a+3,b-36,7,7,1,shade(shirt,1.15))}if(!design&&p.shirt===19){g.font='bold 8px system-ui';g.fillStyle='#eee6ff';g.textAlign='center';g.fillText('G.',a,b-30)}if(design?.pattern===1){for(let j=0;j<3;j++)line(g,a-11,b-37+j*5,a+11,b-37+j*5,1.4,shade(shirt,.67))}else if(design?.pattern===2){for(let j=0;j<3;j++)for(let k=0;k<3;k++)ellipse(g,a-8+k*8,b-38+j*6,1.1,1.1,shade(shirt,1.35))}else if(design?.pattern===3){poly(g,[[a-11,b-24],[a+12,b-39],[a+12,b-33],[a-2,b-24]],shade(shirt,1.28))}
 const face=g.createRadialGradient(a-5,b-69,2,a,b-61,20);face.addColorStop(0,shade(skin,1.08));face.addColorStop(1,shade(skin,.88));
 if([6,8,9,10,11,13].includes(style)){rounded(g,a-18,b-80,36,43,14,shade(hair,.8));if(style===8||style===11)ellipse(g,a+16,b-40,6,12,hair)}
 ellipse(g,a-14,b-60,4,5,shade(skin,.88));ellipse(g,a+14,b-60,4,5,skin);ellipse(g,a,b-61,15,17,face);
 if(style===3||style===7){rounded(g,a-16,b-80,32,16,6,hair);line(g,a-10,b-77,a+9,b-76,1,shade(hair,1.3))}
 else if(style===4||style===12){for(let i=0;i<7;i++)ellipse(g,a-14+i*5,b-75+(i%2)*3,6,8,hair);for(let i=0;i<4;i++)ellipse(g,a-11+i*7,b-80,4,5,shade(hair,1.2))}
 else if(style===5){ellipse(g,a,b-83,8,8,hair);ellipse(g,a,b-75,16,10,hair);ellipse(g,a-13,b-68,4,8,hair)}
 else if(style===6||style===10||style===13){ellipse(g,a-3,b-77,17,11,hair);rounded(g,a-16,b-73,9,23,4,hair);rounded(g,a+9,b-73,8,25,4,hair);line(g,a-12,b-72,a-12,b-57,1,shade(hair,1.35))}
 else if(style===8||style===11){ellipse(g,a,b-77,17,10,hair);for(let k=0;k<4;k++)ellipse(g,a-13+k*8,b-71+(k%2)*2,5,7,hair);line(g,a+14,b-61,a+16,b-43,4,hair)}
 else if(style===9){ellipse(g,a,b-77,17,11,hair);for(let j=0;j<5;j++)line(g,a-13+j*6,b-77,a-14+j*6,b-56,4,shade(hair,.95))}
 else if(style===14){ellipse(g,a,b-77,17,11,hair);poly(g,[[a-15,b-75],[a-6,b-83],[a+2,b-72],[a+13,b-83],[a+16,b-70],[a+3,b-68]],hair)}
 else if(style===15){ellipse(g,a,b-76,17,11,hair);ellipse(g,a-14,b-69,5,8,hair);ellipse(g,a+14,b-69,5,8,hair);line(g,a-15,b-73,a+15,b-73,3,'#7d788a')}
 else{ellipse(g,a-3,b-76,17,11,hair);ellipse(g,a-13,b-68,5,9,hair);ellipse(g,a+13,b-69,5,7,hair);line(g,a-10,b-78,a+4,b-80,1.2,shade(hair,1.28))}
 if(back){ellipse(g,a,b-62,15.5,17,hair);ellipse(g,a-4,b-72,10,8,shade(hair,1.12));line(g,a-8,b-74,a+6,b-72,1,shade(hair,1.28));if([6,8,9,10,11,13].includes(style))rounded(g,a-14,b-70,28,32,9,hair);if([1,3,6,7,14,17].includes(p.shirt)||design?.base==='hoodie')ellipse(g,a,b-43,11,7,shade(shirt,.72));}
 if(!back){ const blink=t%3700>3560,look=dir*1.4;line(g,a-9+look,b-65,a-4+look,b-65,1.2,shade(hair,.85));line(g,a+4+look,b-65,a+9+look,b-65,1.2,shade(hair,.85));
 for(const dx of [-5,5]){ellipse(g,a+dx+look,b-61,1.8,blink?.5:2.5,'#2d2632');if(!blink)ellipse(g,a+dx+look-.4,b-61.8,.55,.7,'#f7f4ea')}
 ellipse(g,a-10,b-56,3,1.5,'#d98e862c');ellipse(g,a+10,b-56,3,1.5,'#d98e862c');line(g,a-2,b-54,a+2,b-54,1.2,'#a46d60');
 if([1,2,3,4,5].includes(acc)){const colors=['#464453','#8e739e','#c0a17b','#474752','#c9bfae'];const cc=colors[acc-1];if(acc===4){rounded(g,a-17,b-78,34,12,5,cc);line(g,a-8,b-70,a+20,b-70,4,cc)}else if(acc===5){rounded(g,a-18,b-84,36,16,9,cc);rounded(g,a-19,b-73,38,5,2,shade(cc,.8))}else{rounded(g,a-17,b-83,34,15,7,cc);rounded(g,a-18,b-72,36,4,2,shade(cc,.78))}}
 if([6,7,8].includes(acc)){const cc=acc===6?'#393645':acc===7?'#bd9d68':'#af9aaf';for(const dx of [-6,6]){g.beginPath();g.roundRect(a+dx-5,b-65,10,8,acc===7?4:2);g.strokeStyle=cc;g.lineWidth=1.5;g.stroke();if(acc===8){g.fillStyle='#544c6d88';g.fill()}}line(g,a-1,b-62,a+1,b-62,1.2,cc)}
 if([9,10,11].includes(acc)){const cc=acc===9?'#d6b473':acc===10?'#d3d1d8':'#a6c8bd';line(g,a-5,b-47,a,b-40,1.7,cc);line(g,a,b-40,a+5,b-47,1.7,cc);ellipse(g,a,b-39,2.5,2.5,cc)}
 if([12,13,14].includes(acc)){const cc=acc===12?'#6d647c':acc===13?'#c0b7b1':'#c394b4';g.beginPath();g.arc(a,b-69,17,Math.PI,0);g.strokeStyle=cc;g.lineWidth=3;g.stroke();rounded(g,a-19,b-66,5,12,2,cc);rounded(g,a+14,b-66,5,12,2,cc)}
 if([15,16,17].includes(acc)){const cc=acc===15?'#866c58':acc===16?'#aaa1c6':'#618b81';rounded(g,a+9,b-38,12,18,4,cc);line(g,a-10,b-44,a+13,b-28,3,shade(cc,.8))}
 if(acc===18||acc===19){const cc=acc===18?'#e4bb73':'#d2d6db';ellipse(g,a-14,b-55,2,2.5,cc);ellipse(g,a+14,b-55,2,2.5,cc)}
 if(expr){const ey=b-60,m=b-54;if([1,2,3,4].includes(expr)){g.beginPath();g.arc(a,m-1,3,0,Math.PI);g.strokeStyle='#9c6260';g.lineWidth=1.2;g.stroke()}else if([5,6,7].includes(expr)){ellipse(g,a,m,2.6,2.9,'#9c6260')}else if([8,9].includes(expr)){line(g,a-8,ey-3,a-3,ey-5,1.4,'#473640');line(g,a+3,ey-5,a+8,ey-3,1.4,'#473640')}else{line(g,a-4,m,a+4,m,1.4,'#985e5c')}}
 }else if([1,2,3,4,5].includes(acc)){const cc=['#464453','#8e739e','#c0a17b','#474752','#c9bfae'][acc-1];rounded(g,a-17,b-83,34,14,7,cc);rounded(g,a-18,b-73,36,4,2,shade(cc,.8))}
 if(label){g.font='600 12px system-ui';const name=String(p.name||'').slice(0,22),w=g.measureText(name).width+16;rounded(g,a-w/2,b-99,w,20,7,'#141923db');g.fillStyle='#f6f4ee';g.textAlign='center';g.fillText(name,a,b-85)}
}
const props={plaza:[['tree',0,0],['tree',9,0],['tree',0,9],['tree',9,9],['fountain',4,4],['bench',2,4],['bench',7,4],['plant',2,1],['plant',7,1],['plant',2,8],['plant',7,8],['streetlight',3,2],['streetlight',6,7],['planter',1,6],['planter',8,3],['kiosk',8,1]],cafe:[['counter',0,1],['counter',1,1],['coffee-machine',2,1],['table',4,2],['chair',4,3],['table',7,2],['chair',7,3],['sofa',1,6],['table',4,7],['chair',4,8],['plant',0,0],['plant',9,0],['lamp',9,8]],club:[['speaker',0,0],['speaker',9,0],['dj',4,0],['counter',2,0],['counter',3,0],['sofa',0,5],['sofa',9,5],['lamp',1,8],['lamp',8,8],['plant',0,9],['plant',9,9]],mall:[['rack',1,1],['rack',3,1],['rack',5,1],['rack',7,1],['mirror',0,4],['mirror',9,4],['counter',2,6],['planter',8,6],['sofa',3,8],['lamp',7,8]],garden:[['tree',0,0],['tree',9,0],['tree',0,9],['tree',9,9],['fountain',4,4],['planter',2,2],['planter',7,2],['planter',2,7],['planter',7,7],['bench',3,5],['bench',6,5],['streetlight',1,4],['streetlight',8,4]]};
// Architectural finish is rendered in the same projection as the walkable map.
function finishArchitecture(g,kind){
 const indoor=kind!=='plaza'&&kind!=='garden';
 if(!indoor){
  for(const [x,y] of [[.35,3.2],[.35,6.2],[9.65,3.2],[9.65,6.2]]){
   const [a,b]=point(x,y);ellipse(g,a,b,8,4,'#344d4655');ellipse(g,a,b-3,7,4,'#d8ccae');ellipse(g,a,b-4,4,2,'#e9dfc6');
  }
  // Inlaid stone compass at the intersection; no collision or artificial NPCs.
  const [a,b]=point(5.5,5.5);g.beginPath();g.ellipse(a,b,30,15,0,0,Math.PI*2);g.lineWidth=2;g.strokeStyle='#8e9a87';g.stroke();
  poly(g,[[a,b-13],[a+5,b-3],[a+25,b],[a+5,b+3],[a,b+13],[a-5,b+3],[a-25,b],[a-5,b-3]],'#ede0c6','#87968a');
  for(let i=0;i<10;i++){const [a,b]=point(i+.5,.08);ellipse(g,a,b,5,2,'#e4d8bc');const [x,y]=point(.08,i+.5);ellipse(g,x,y,5,2,'#e4d8bc')}
 }else{
  // Hand-lettered room signs and framed poster artwork on the back walls.
  const words=kind==='cafe'?['AURORA','COFFEE / SOCIAL']:kind==='mall'?['WORLD','FASHION / STUDIO']:kind==='club'?['STUDIO','NIGHT / LIVE']:['AT HOME','YOUR OWN SPACE'];
  const [a,b]=point(0,4.4,85);g.save();g.translate(a,b);g.transform(1,-.5,0,1,0,0);rounded(g,-38,-16,76,32,4,'#34333d');rounded(g,-36,-14,72,28,3,kind==='club'?'#514367':'#ede2cf');g.textAlign='center';g.font='800 10px system-ui';g.fillStyle=kind==='club'?'#e4c6ff':'#4b4d52';g.fillText(words[0],0,-1);g.font='600 5px system-ui';g.fillText(words[1],0,8);g.restore();
  for(let i=0;i<3;i++){const [a,b]=point(1.1+i*3.5,0,105);line(g,a,b,a,b+27,1.8,'#61575d');ellipse(g,a,b+29,13,5,kind==='club'?'#a68ac7':'#d7b88e');ellipse(g,a,b+31,9,3,'#fff1c2');const glow=g.createRadialGradient(a,b+34,1,a,b+34,31);glow.addColorStop(0,'#ffe2b035');glow.addColorStop(1,'#ffe2b000');g.fillStyle=glow;g.fillRect(a-32,b+2,64,64)}
 }
}
function materialGrain(g,kind){
 // Deterministic micro-detail, cached with room background.
 for(let i=0;i<1100;i++){const x=(i*1597%10000)/1000,y=(i*3499%10000)/1000;const [a,b]=point(x,y);g.fillStyle=i%3?'#f5e6c812':'#263e3c12';g.fillRect(a,b,1+(i%3)*.4,1)}
}
function background(g,kind,t,style={}){
 const outdoors=kind==='plaza'||kind==='garden',club=kind==='club';
 const sky=g.createLinearGradient(0,0,0,H);
 sky.addColorStop(0,outdoors?'#e4c9a4':club?'#3a3456':'#6a7381');
 sky.addColorStop(.48,outdoors?'#71918e':club?'#22263a':'#3e4d58');sky.addColorStop(1,outdoors?'#344d50':'#17242b');
 g.fillStyle=sky;g.fillRect(0,0,W,H);
 if(outdoors){
 const sun=g.createRadialGradient(670,14,4,670,14,280);sun.addColorStop(0,'#fff0ca88');sun.addColorStop(1,'#fff0ca00');g.fillStyle=sun;g.fillRect(0,0,W,H);
 for(let n=0;n<17;n++){const x=n*55-16,h=36+(n*37%75),y=125-h;rounded(g,x,y,44,h+36,3,n%2?'#6f929099':'#88a5a099');for(let z=0;z<3;z++)for(let q=0;q<4;q++)if(y+12+q*13<125)rounded(g,x+6+z*12,y+9+q*13,5,7,1,'#e7d8ad44')}
 // A neighborhood of individual facades, not a row of identical towers.
 const facades=[[-26,66,101,94,'#b8a89a','terrace'],[76,57,86,105,'#d8bf9b','cafe'],[165,83,66,79,'#92a9a2','studio'],[235,38,105,124,'#b2a9ab','loft'],[344,65,86,97,'#c6b29e','shop'],[433,83,64,79,'#98aab3','loft'],[500,49,106,113,'#bba999','terrace'],[610,69,94,93,'#c8bfa5','cafe'],[709,44,85,118,'#a5aaa9','studio'],[797,78,72,84,'#b9b09e','shop']];
 for(const [x,y,w,h,col,type] of facades){
  const side=13,roof=9;poly(g,[[x,y],[x+side,y-roof],[x+w+side,y-roof],[x+w,y]],shade(col,1.13));poly(g,[[x+w,y],[x+w+side,y-roof],[x+w+side,y+h-roof],[x+w,y+h]],shade(col,.76));
  const light=g.createLinearGradient(x,y,x+w,y+h);light.addColorStop(0,shade(col,1.06));light.addColorStop(1,shade(col,.85));g.fillStyle=light;g.fillRect(x,y,w,h);
  rectTrim(x,y,w,4,shade(col,.85));rectTrim(x,y+5,w,2,shade(col,1.15));
  const floors=Math.floor((h-28)/24),cols=Math.max(2,Math.floor(w/23)),dx=(w-12)/cols;
  for(let row=0;row<floors;row++)for(let j=0;j<cols;j++){
   const xx=x+6+j*dx,yy=y+11+row*24;rounded(g,xx,yy,dx-5,17,type==='terrace'?3:1,'#596e79');rounded(g,xx+1,yy+1,dx-7,14,(type==='terrace'?2:1),((j+row)%4===0?'#d6bd89':'#849eaa'));
   line(g,xx+(dx-5)/2,yy+1,xx+(dx-5)/2,yy+15,1,'#d3c8b4');line(g,xx,yy+17,xx+dx-5,yy+17,2,shade(col,.72));
   if(type==='terrace'||(type==='loft'&&row%2===0)){rectTrim(xx-1,yy+17,dx-3,3,shade(col,.73));for(let k=0;k<3;k++)line(g,xx+2+k*4,yy+11,xx+2+k*4,yy+17,.8,'#5a686a')}
  }
  rectTrim(x,y+h-25,w,25,shade(col,.76));
  if(type==='cafe'||type==='shop'){for(let j=0;j<cols;j++){rounded(g,x+6+j*dx,y+h-21,dx-5,16,1,'#637a80');line(g,x+7+j*dx,y+h-8,x+dx-1+j*dx,y+h-19,1,'#e0d1b644')}
   for(let j=0;j<8;j++)poly(g,[[x+2+j*(w-4)/8,y+h-27],[x+2+(j+1)*(w-4)/8,y+h-27],[x+(j+1)*w/8,y+h-20],[x+j*w/8,y+h-20]],j%2?'#b88482':'#eddfbc');
   g.font='700 6px system-ui';g.textAlign='center';g.fillStyle='#f1e6d1';g.fillText(type==='cafe'?'COFFEE':'STUDIO',x+w/2,y+h-31);
  }else{rounded(g,x+w/2-8,y+h-22,16,22,3,'#4f6671');for(let j=0;j<2;j++)rounded(g,x+5+j*(w-16),y+h-19,7,12,1,'#8d9b9b')}
  if(type==='terrace'){rectTrim(x+10,y-6,w-20,4,'#80938a');for(let j=0;j<4;j++){ellipse(g,x+18+j*(w-30)/3,y-8,6,5,'#65856c')}}
 }
 function rectTrim(x,y,w,h,col){g.fillStyle=col;g.fillRect(x,y,w,h)}
 // A connected streetscape under the raised playable terrace.
 const road=g.createLinearGradient(0,157,0,H);road.addColorStop(0,'#879e97');road.addColorStop(1,'#3e605c');g.fillStyle=road;g.fillRect(0,158,W,H-158);
 poly(g,[[0,175],[W,175],[W,212],[0,212]],'#778785');
 line(g,0,178,W,178,3,'#c1bbaa');line(g,0,212,W,212,3,'#a9ac9a');
 for(let x=0;x<W;x+=44)line(g,x,194,x+19,194,1.5,'#e4d9bd88');
 for(let x=0;x<W;x+=35)line(g,x,214,x+9,222,1,'#c5c9b34d');

 const haze=g.createLinearGradient(0,82,0,158);haze.addColorStop(0,'#e9e0c500');haze.addColorStop(1,'#96aca6a0');g.fillStyle=haze;g.fillRect(0,82,W,76);
 }
 const shadow=g.createRadialGradient(OX,340,80,OX,340,430);shadow.addColorStop(0,'#0f1e2b8a');shadow.addColorStop(1,'#0f1e2b00');g.fillStyle=shadow;g.fillRect(0,0,W,H);
 const base=outdoors?'#9ca68e':club?'#635c75':'#ac9984';
 if(outdoors){const shadow=g.createRadialGradient(OX,353,70,OX,353,380);shadow.addColorStop(0,'#142d2860');shadow.addColorStop(1,'#142d2800');g.fillStyle=shadow;g.fillRect(0,160,W,H-160)}
 box(g,0,0,10,10,28,shade(base,.8),-28);
 if(outdoors){for(let i=0;i<10;i++){const a=point(i,10,-8),b=point(i+1,10,-8),q=point(10,i,-8),r=point(10,i+1,-8);line(g,...a,...b,2,'#c8bba0');line(g,...q,...r,2,'#b7b398');line(g,...point(i,10,-12),...point(i,10,-26),1,'#283c3b55');line(g,...point(10,i,-12),...point(10,i,-26),1,'#283c3b55')}}
 for(let y=0;y<10;y++)for(let x=0;x<10;x++){
  const path=outdoors&&(x===4||x===5||y===4||y===5);
  let tile=outdoors?(path?['#d9cdb8','#cbbfae','#e0d4be'][(x+y)%3]:['#93ad80','#8ba77b','#9db589'][(x*7+y*3)%3]):club?(x>2&&x<8&&y>2&&y<8?((x+y+Math.floor(t/2000))%2?'#81739f':'#746d94'):'#59566b'):['#c9b59e','#bea88f','#ccb89f'][(x+y*3)%3];
  if(kind==='home'&&style.floor){const color=['#c9b59e','#e1d8c6','#62636a','#91aa95','#b4a4c9','#bb8d76'][style.floor]||'#c9b59e';tile=shade(color,[1,.94,1.04][(x+y*3)%3])}
 const corners=[point(x,y),point(x+1,y),point(x+1,y+1),point(x,y+1)];
  poly(g,corners,tile,shade(tile,.9));
  if(path){line(g,...point(x+.5,y),...point(x+.5,y+1),.65,'#979e9155');line(g,...point(x,y+.5),...point(x+1,y+.5),.65,'#979e9155')}
  else if(outdoors){for(let k=0;k<5;k++){const[a,b]=point(x+.15+((k*17+x*3)%7)/10,y+.15+((k*3+y*2)%7)/10);line(g,a,b,a-1,b-3,1,'#597d5a55');if((x*13+y*7+k)%11===0){ellipse(g,a,b-1,1.8,1.5,'#e3c8a0');ellipse(g,a+1,b-2,1.2,1.1,'#f7e8c5')}}}
  else if(!club){for(let k=1;k<4;k++)line(g,...point(x+k*.25,y+.05),...point(x+k*.25,y+.95),.5,'#977d6355')}
 }
 materialGrain(g,kind);
 if(!outdoors){const wall=club?'#655674':kind==='cafe'?'#c2ae9e':kind==='mall'?'#c6b9ce':(['#c3c1b4','#eee2cf','#62616f','#9eafa1','#b4a4c9','#bd9382'][style.wall||0]||'#c3c1b4');
 const right=[point(0,0),point(10,0),point(10,0,110),point(0,0,110)],left=[point(0,0),point(0,10),point(0,10,110),point(0,0,110)];
 poly(g,right,wall);poly(g,left,shade(wall,.81));
 for(let x=0;x<10;x++){line(g,...point(x,0,7),...point(x+1,0,7),5,shade(wall,.66));line(g,...point(x,0,109),...point(x+1,0,109),5,shade(wall,1.1));line(g,...point(0,x,7),...point(0,x+1,7),5,shade(wall,.62));line(g,...point(0,x,109),...point(0,x+1,109),5,shade(wall,.98))}
 for(let x=1;x<9;x+=3){const pane=[point(x,0,25),point(x+2,0,25),point(x+2,0,88),point(x,0,88)];poly(g,pane,'#434f58');poly(g,[point(x+.09,0,29),point(x+1.91,0,29),point(x+1.91,0,84),point(x+.09,0,84)],club?'#626a99':'#8eaeb6');line(g,...point(x+1,0,29),...point(x+1,0,84),2,'#d5c8b4');line(g,...point(x+.09,0,56),...point(x+1.91,0,56),2,'#d5c8b4');poly(g,[point(x+.16,0,80),point(x+.42,0,80),point(x+1.6,0,31),point(x+1.33,0,31)],'#f7e7c929')}
 for(let y=1;y<9;y+=3){const fill=club?'#a392cf':kind==='cafe'?'#987964':'#8c998f';poly(g,[point(0,y,35),point(0,y+1.6,35),point(0,y+1.6,77),point(0,y,77)],shade(wall,.53));poly(g,[point(0,y+.08,39),point(0,y+1.52,39),point(0,y+1.52,73),point(0,y+.08,73)],fill)}
 }
 finishArchitecture(g,kind);
}
function orientedFurniture(g,item,x,y,t,rotation=0){if(!rotation){furniture(g,item,x,y,t);return}const [a]=point(x+.5,y+.5);g.save();g.translate(a*2,0);g.scale(-1,1);furniture(g,item,x,y,t);g.restore()}
function scenery(g,kind,t,decor=[]){
 background(g,kind,t);
 const list=kind==='home'?decor.map(p=>[p.item,p.x,p.y]):props[kind]||[];
 for(const [item,x,y] of [...list].sort((a,b)=>a[1]+a[2]-b[1]-b[2]))furniture(g,item,x,y,t);
}
export function drawRoomPreview(canvas,kind){canvas.width=420;canvas.height=250;const g=canvas.getContext('2d');g.scale(.5,.5);scenery(g,kind,800)}
function pet(g,kind,x,y,t){
 const[a,b]=point(x+.85,y+.8);const hop=Math.sin(t/380)*1.3;const fur=kind==='cat'?'#d4a583':kind==='dog'?'#b88d64':'#e2dce1';
 ellipse(g,a,b+2,12,5,'#17222b55');ellipse(g,a-3,b-8+hop,11,8,shade(fur,.92));
 if(kind==='rabbit'){ellipse(g,a+4,b-28+hop,3,9,fur);ellipse(g,a+10,b-28+hop,3,9,fur);ellipse(g,a+4,b-27+hop,1,5,'#d3a6b3');ellipse(g,a+10,b-27+hop,1,5,'#d3a6b3')}
 else if(kind==='cat'){poly(g,[[a,b-16+hop],[a+1,b-26+hop],[a+7,b-19+hop]],fur);poly(g,[[a+8,b-19+hop],[a+14,b-25+hop],[a+15,b-15+hop]],fur);line(g,a-11,b-8+hop,a-18,b-16+Math.sin(t/180)*3,4,fur)}
 else{ellipse(g,a,b-17+hop,4,8,shade(fur,.72));ellipse(g,a+14,b-17+hop,4,8,shade(fur,.72));line(g,a-10,b-8,a-17,b-13+Math.sin(t/100)*5,4,fur)}
 ellipse(g,a+7,b-15+hop,9,8,fur);ellipse(g,a+5,b-16+hop,1.4,1.8,'#332d37');ellipse(g,a+11,b-16+hop,1.4,1.8,'#332d37');ellipse(g,a+9,b-12+hop,2,1.5,'#a36c72');
}
export function drawPet(canvas,kind){canvas.width=120;canvas.height=100;const g=canvas.getContext('2d');g.translate(60-OX,78-OY-18);g.translate(-6,0);pet(g,kind,0,0,0)}
export function drawDesign(canvas,d){canvas.width=180;canvas.height=180;const g=canvas.getContext('2d');const color=['#24232d','#ece5d8','#a99bd5','#a2bfad','#c28c9c','#91a5c8','#b5936b','#59645c'][d.color]||'#a99bd5';const grad=g.createLinearGradient(40,30,140,150);grad.addColorStop(0,shade(color,1.15));grad.addColorStop(1,shade(color,.78));g.beginPath();g.moveTo(68,29);g.lineTo(40,42);g.lineTo(18,79);g.lineTo(45,96);g.lineTo(56,76);g.lineTo(54,151);g.quadraticCurveTo(90,159,126,151);g.lineTo(124,76);g.lineTo(135,96);g.lineTo(162,79);g.lineTo(140,42);g.lineTo(112,29);g.quadraticCurveTo(90,48,68,29);g.closePath();g.fillStyle=grad;g.fill();g.strokeStyle=shade(color,.65);g.lineWidth=2;g.stroke();g.save();g.clip();if(d.pattern===1){for(let y=57;y<150;y+=16)line(g,54,y,126,y,5,shade(color,.7))}if(d.pattern===2){for(let x=60;x<130;x+=18)for(let y=55;y<150;y+=18)ellipse(g,x,y,2.2,2.2,shade(color,1.4))}if(d.pattern===3){poly(g,[[54,145],[126,68],[126,95],[76,154]],shade(color,1.3))}g.restore();if(d.base==='hoodie'){ellipse(g,90,38,23,19,shade(color,.77));ellipse(g,90,39,15,12,shade(color,.63));line(g,83,49,79,70,2,'#d7d1c9');line(g,97,49,101,70,2,'#d7d1c9');rounded(g,72,119,36,20,5,shade(color,.88))}else if(d.base==='varsity'){line(g,90,49,90,151,3,'#e3ded4');for(let y=58;y<145;y+=15)ellipse(g,94,y,2,2,'#e3ded4');rounded(g,65,62,14,15,3,'#eee4d6')}else{line(g,70,35,90,45,2,shade(color,.7));line(g,90,45,110,35,2,shade(color,.7))}line(g,56,149,124,149,2,shade(color,.68))}
function findPath(start,end,blocked){
 const solid=new Set((blocked||[]).map(c=>c.x+':'+c.y)),key=(x,y)=>x+':'+y;
 const sx=Math.max(0,Math.min(9,Math.round(start.x))),sy=Math.max(0,Math.min(9,Math.round(start.y)));
 const queue=[{x:sx,y:sy}],parents=new Map([[key(sx,sy),null]]);
 for(let i=0;i<queue.length;i++){const p=queue[i];if(p.x===end.x&&p.y===end.y){const path=[];let v=p;while(v){path.unshift(v);v=parents.get(key(v.x,v.y))}return path.slice(1)}for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const x=p.x+dx,y=p.y+dy,k=key(x,y);if(x>=0&&x<10&&y>=0&&y<10&&!solid.has(k)&&!parents.has(k)){parents.set(k,p);queue.push({x,y})}}}
 return [];
}
export function makeWorldCanvas(canvas,get,onTile,onPlayer){const g=canvas.getContext('2d');let frame,active=true,last=0;const floor=document.createElement('canvas');floor.width=W;floor.height=H;const fg=floor.getContext('2d');let floorKey='';const visuals=new Map();let hit=[],hover=null;canvas.width=W;canvas.height=H;function render(t){if(!active)return;const data=get(),kind=data.room?.kind||'plaza';const key=kind+':'+(data.room?.floor||0)+':'+(data.room?.wall||0)+':'+(kind==='club'?Math.floor(t/2000):'');if(key!==floorKey){background(fg,kind,t,data.room);floorKey=key}g.drawImage(floor,0,0);if(hover){const {x,y}=hover;const blocked=data.room?.blocked?.some(p=>p.x===x&&p.y===y);poly(g,[point(x,y),point(x+1,y),point(x+1,y+1),point(x,y+1)],blocked?'#b86a7844':'#d9c9ff44',blocked?'#b86a78':'#d9c9ff')}const dt=Math.min(50,t-last||16);last=t;const items=(kind==='home'?(data.room?.decor||[]).map(p=>[p.item,p.x,p.y,p.rotation||0]):props[kind]||[]).map(([item,x,y,rotation])=>({item,x,y,rotation}));const seen=new Set();for(const p of data.players||[]){seen.add(p.uid);let v=visuals.get(p.uid);if(!v){v={x:p.x,y:p.y,dir:1,back:false,target:p.x+':'+p.y,path:[]};visuals.set(p.uid,v)}const target=p.x+':'+p.y;if(v.target!==target){v.target=target;v.path=findPath(v,p,(data.room?.blocked||[]).filter(c=>p.emote!=='sit'||c.x!==p.x||c.y!==p.y));if(!v.path.length)v.path=[{x:p.x,y:p.y}]}const next=v.path[0]||p,dx=next.x-v.x,dy=next.y-v.y,distance=Math.hypot(dx,dy),speed=Math.min(1,dt/Math.max(1,distance*145));if(distance>.025){v.dir=dx-dy<0?-1:1;v.back=dx+dy<0}v.x+=dx*speed;v.y+=dy*speed;if(distance<.04||speed===1){v.x=next.x;v.y=next.y;if(v.path.length)v.path.shift()}items.push({p,x:v.x,y:v.y,walking:distance>.025||v.path.length>0,dir:v.dir,back:v.back})}for(const id of visuals.keys())if(!seen.has(id))visuals.delete(id);items.sort((a,b)=>a.x+a.y-b.x-b.y);hit=[];for(const o of items){if(o.p){if(o.p.pet)pet(g,o.p.pet,o.x,o.y,t);avatar(g,o.p,o.x,o.y,t,o.walking,true,o.dir,o.back&&!['sit','dance','wave','cheer'].includes(o.p.emote));const[a,b]=point(o.x+.5,o.y+.5);hit.push({p:o.p,x:a,y:b})}else orientedFurniture(g,o.item,o.x,o.y,t,o.rotation)}frame=requestAnimationFrame(render)}
function click(e){const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left)*W/r.width,b=(e.clientY-r.top)*H/r.height;for(const h of [...hit].reverse())if(Math.abs(a-h.x)<18&&b<h.y-16&&b>h.y-95){onPlayer(h.p);return}const x=Math.floor(((a-OX)/S+(b-OY)/T)/2),y=Math.floor(((b-OY)/T-(a-OX)/S)/2);if(x>=0&&x<10&&y>=0&&y<10)onTile(x,y)}
function pointer(e){const r=canvas.getBoundingClientRect(),a=(e.clientX-r.left)*W/r.width,b=(e.clientY-r.top)*H/r.height,x=Math.floor(((a-OX)/S+(b-OY)/T)/2),y=Math.floor(((b-OY)/T-(a-OX)/S)/2);hover=x>=0&&x<10&&y>=0&&y<10?{x,y}:null}function leave(){hover=null}canvas.addEventListener('pointermove',pointer);canvas.addEventListener('pointerleave',leave);canvas.addEventListener('click',click);frame=requestAnimationFrame(render);return()=>{active=false;cancelAnimationFrame(frame);canvas.removeEventListener('click',click);canvas.removeEventListener('pointermove',pointer);canvas.removeEventListener('pointerleave',leave)}}
export function drawAvatar(canvas,p){const g=canvas.getContext('2d');canvas.width=120;canvas.height=120;g.clearRect(0,0,120,120);g.save();g.translate(60-OX,105-OY-T);avatar(g,p,0,0,0,false,false);g.restore()}
export function drawItem(canvas,item){const g=canvas.getContext('2d');canvas.width=120;canvas.height=100;g.clearRect(0,0,120,100);g.save();g.translate(60-OX,78-OY-T);furniture(g,item,0,0,0);g.restore()}
