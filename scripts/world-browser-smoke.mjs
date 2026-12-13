import {createServer} from 'node:http';
import {readFile,mkdir} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {activityAsset} from '../src/activity-page.ts';
const server=createServer(async(req,res)=>{
 const path=new URL(req.url,'http://localhost').pathname;
 if(path==='/style.css'){res.setHeader('content-type','text/css');res.end(await activityAsset('/activity/style.css').text());return}
 if(path==='/directory.js'){res.setHeader('content-type','text/javascript');res.end(await readFile('activity/directory.js'));return}
 res.setHeader('content-type','text/html');res.end('<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="app"></div><script type="module">import {mountDirectory} from "/directory.js";const members=[{id:"123456789012345678",name:"Alice",username:"alice",bot:false},{id:"223456789012345678",name:"Bruno",username:"bruno",bot:true}];await mountDirectory(document.querySelector("#app"),async({query,after})=>({server:{name:"Servidor de teste",members:123,online:45,boosts:2,roles:8},members:query?members.filter(m=>m.name.toLowerCase().includes(query.toLowerCase())):after?[members[1]]:[members[0]],next:query||after?null:members[0].id,updatedAt:Date.now()}));</script>');
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const url='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({headless:true});
try{
 await mkdir('world-screenshots',{recursive:true});
 for(const [name,viewport] of [['desktop',{width:1366,height:768}],['mobile',{width:390,height:844}]]){
  const p=await browser.newPage({viewport}),errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);await p.getByRole('heading',{name:'Servidor de teste'}).waitFor();
  assert.equal(await p.locator('.stat-card').count(),4);assert.equal(await p.locator('.stat-card').first().locator('strong').textContent(),'123');
  await p.getByRole('button',{name:'Próxima'}).click();await p.getByText('Bruno',{exact:true}).waitFor();
  await p.getByRole('button',{name:'Anterior'}).click();await p.getByText('Alice',{exact:true}).waitFor();
  await p.getByRole('textbox',{name:'Buscar membro'}).fill('Bruno');await p.getByRole('button',{name:'Buscar',exact:true}).click();await p.getByText('Bruno',{exact:true}).waitFor();
  await p.getByRole('button',{name:'Limpar'}).click();await p.getByText('Alice',{exact:true}).waitFor();
  await p.getByRole('button',{name:'Atualizar'}).click();await p.getByRole('button',{name:'Atualizar'}).waitFor();
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true);assert.deepEqual(errors,[]);
  await p.screenshot({path:'world-screenshots/'+name+'-directory.png',fullPage:true});await p.close();
 }
 console.log('Directory desktop and mobile: statistics, pagination, search, clear and refresh passed.');
}finally{await browser.close();await new Promise(r=>server.close(r))}
