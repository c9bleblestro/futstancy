import test from 'node:test';
import assert from 'node:assert/strict';
import { activityPayload, oauthLink, rpcCallback, rpcStatus, rpcControl, renewRpc } from '../src/rpc-cloud.ts';
const uid='123456789012345678';
const app='234567890123456789';
const draft={name:'GAMESTANCY',details:'Detalhes',state:'Estado',image:'logo',type:'playing',clock:true};
function fake(){
  const store=new Map<string,string>();
  const DB={
    prepare(sql:string){
      let args:any[]=[];
      return {
        bind(...v:any[]){args=v;return this;},
        async first(){
          if(sql.startsWith('SELECT value'))return store.has(args[0])?{value:store.get(args[0])}:null;
          if(sql.startsWith('DELETE')&&sql.includes('RETURNING')){const v=store.get(args[0]);store.delete(args[0]);return v?{value:v}:null;}
          throw Error(sql);
        },
        async run(){
          let changes=0;
          if(sql.startsWith('INSERT')){
            if(!sql.includes('$.expires')||!store.has(args[0])||JSON.parse(store.get(args[0])!).expires<args[2]){store.set(args[0],args[1]);changes=1;}
          }else if(sql.includes('LIKE')){for(const [k,v] of store)if(k.startsWith('rpc_cloud:state:')&&JSON.parse(v).expires<args[0]){store.delete(k);changes++;}}
          else if(sql.startsWith('DELETE')){if(args.length===1||store.get(args[0])===args[1])changes=Number(store.delete(args[0]));}
          else throw Error(sql);
          return {meta:{changes}};
        }
      };
    }
  };
  const env={DB:DB as any,DISCORD_PUBLIC_KEY:'',DISCORD_APPLICATION_ID:app,RPC_ENABLED:'true',RPC_CLIENT_SECRET:'test-secret-not-production',RPC_ENCRYPTION_KEY:Buffer.alloc(32,7).toString('base64'),RPC_REDIRECT_URI:'https://example.com/rpc/callback',RPC_TEST_USERS:uid};
  return {store,env};
}
test('payload only uses validated activity types and fields',()=>{
  assert.deepEqual(activityPayload(app,draft,123),{name:'GAMESTANCY',details:'Detalhes',state:'Estado',assets:{large_image:'logo'},application_id:app,type:0,platform:'desktop',timestamps:{start:123}});
  assert.throws(()=>activityPayload(app,{...draft,type:'constructor'},123));
  assert.throws(()=>activityPayload(app,{...draft,image:'https://invalid'},123));
  assert.equal('timestamps' in activityPayload(app,{...draft,clock:false},123),false);
});
test('consent, identity, encrypted storage, publication, renewal, stop, revoke; mocked Discord',async()=>{
  const {env,store}=fake();
  const prior=globalThis.fetch;let identity='999999999999999999';let published=0;let stopped=0;let revoked=0;
  const access='fake-access-token',refresh='fake-refresh-token';
  globalThis.fetch=async (input,init)=>{
    const url=String(input);
    if(url.endsWith('/oauth2/token'))return Response.json({access_token:access,refresh_token:refresh,expires_in:3600});
    if(url.endsWith('/users/@me'))return Response.json({id:identity});
    if(url.endsWith('/oauth2/token/revoke')){revoked++;return new Response(null,{status:204});}
    if(url.endsWith('/headless-sessions/delete')){stopped++;return new Response(null,{status:204});}
    if(url.endsWith('/headless-sessions')){
      const body=JSON.parse(String(init?.body));
      assert.equal(body.activities[0].name,draft.name);
      if(published)assert.equal(body.token,'fake-session-token');
      published++;return Response.json({token:'fake-session-token',activities:body.activities});
    }
    throw Error(url);
  };
  try{
    assert.equal((await rpcStatus(env,uid)).available,true);
    assert.equal((await rpcStatus(env,'999999999999999999')).available,false);
    const link=new URL(await oauthLink(env,uid));
    assert.equal(link.hostname,'discord.com');
    assert.equal(link.searchParams.get('code_challenge_method'),'S256');
    const callback=(state:string|null)=>new Request(env.RPC_REDIRECT_URI+'?code=fake&state='+state);
    assert.equal((await rpcCallback(callback(link.searchParams.get('state')),env)).status,400);
    assert.equal((await rpcStatus(env,uid)).connected,false);
    identity=uid;
    const valid=new URL(await oauthLink(env,uid));
    assert.equal((await rpcCallback(callback(valid.searchParams.get('state')),env)).status,200);
    assert.equal((await rpcCallback(callback(valid.searchParams.get('state')),env)).status,400);
    assert.equal((await rpcStatus(env,uid)).connected,true);
    assert.equal((await rpcStatus(env,uid)).active,false);
    const accountKey='rpc_cloud:account:'+uid;
    assert.ok(!store.get(accountKey)!.includes(access));
    assert.ok(!store.get(accountKey)!.includes(refresh));
    await rpcControl(env,uid,'publish',draft);
    assert.equal((await rpcStatus(env,uid)).active,true);
    const r=JSON.parse(store.get(accountKey)!);r.next=0;store.set(accountKey,JSON.stringify(r));
    await renewRpc(env);
    assert.equal(published,2);
    assert.ok(!store.get(accountKey)!.includes('fake-session-token'));
    await rpcControl(env,uid,'stop',draft);
    assert.equal(stopped,1);
    assert.equal((await rpcStatus(env,uid)).active,false);
    await rpcControl(env,uid,'unlink',draft);
    assert.equal(revoked,2);
    assert.equal((await rpcStatus(env,uid)).connected,false);
  }finally{globalThis.fetch=prior;}
});

test('advanced fields preserve legacy payload and allow uploaded assets only on own origin',()=>{
  const origin='https://example.com',image=origin+'/rpc/assets/0123456789abcdef01234567-12345678-1234-1234-1234-123456789012';
  const a=activityPayload(app,{...draft,image,smallImage:image,largeText:'Principal',smallText:'Ícone',largeUrl:'https://example.org',detailsUrl:'https://example.org/text',button1:'Visitar',button1Url:'https://example.org',button2:'Site',button2Url:'https://example.net',display:'details',timer:'progress',duration:60,partyCurrent:2,partyMax:4},100000,origin);
  assert.deepEqual(a.assets,{large_image:image,large_text:'Principal',large_url:'https://example.org',small_image:image,small_text:'Ícone'});
  assert.deepEqual(a.buttons,['Visitar','Site']);
  assert.deepEqual(a.metadata,{button_urls:['https://example.org','https://example.net']});
  assert.deepEqual(a.timestamps,{start:100000,end:3700000});
  assert.deepEqual(a.party,{size:[2,4]});
  assert.equal(a.status_display_type,2);
  assert.throws(()=>activityPayload(app,{...draft,image},100000,'https://other.example'));
  assert.throws(()=>activityPayload(app,{...draft,button1:'Invalid'},100000));
  assert.throws(()=>activityPayload(app,{...draft,button1:'Invalid',button1Url:'javascript:alert(1)'},100000));
  assert.throws(()=>activityPayload(app,{...draft,timer:'countdown'},100000));
  assert.throws(()=>activityPayload(app,{...draft,partyCurrent:4,partyMax:2},100000));
});

test('image uploads accept actual image signatures and stable own-worker URLs',async()=>{
  const {imageMime,ownedAssetUrl}=await import('../src/rpc-assets.ts');
  assert.equal(imageMime(Uint8Array.from([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,0,1,0,0,0,1])),'image/png');
  assert.equal(imageMime(new TextEncoder().encode('<svg onload="alert(1)"></svg>')),'');
  assert.equal(imageMime(new TextEncoder().encode('GIF89a012345678')),'image/gif');
  assert.equal(ownedAssetUrl('https://other.example/rpc/assets/0123456789abcdef01234567-12345678-1234-1234-1234-123456789012','https://example.com'),false);
});
