// Room sockets carry invalidation signals only. D1 remains the authority for
// positions, permissions, chat and privacy; clients fetch their own filtered state.
interface SocketState { acceptWebSocket(socket:WebSocket):void; getWebSockets():WebSocket[] }
type Pair={0:WebSocket;1:WebSocket};
declare const WebSocketPair: {new():Pair};
export class WorldLive {
 private readonly state:SocketState;
 constructor(state:SocketState){this.state=state;}
 async fetch(req:Request):Promise<Response>{
  const path=new URL(req.url).pathname;
  if(path==='/signal'&&req.method==='POST'){
   for(const ws of this.state.getWebSockets()){try{ws.send('refresh')}catch{try{ws.close(1011,'Disconnected')}catch{}}}
   return new Response(null,{status:204});
  }
  if(path!=='/connect'||req.headers.get('upgrade')?.toLowerCase()!=='websocket')return new Response('Not found',{status:404});
  if(this.state.getWebSockets().length>=80)return new Response('Room busy',{status:503});
  const pair=new WebSocketPair();this.state.acceptWebSocket(pair[1]);
  return new Response(null,{status:101,headers:{'Sec-WebSocket-Protocol':'gw-v1'},webSocket:pair[0]} as ResponseInit);
 }
 webSocketMessage(ws:WebSocket,message:string|ArrayBuffer){if(message==='ping'){try{ws.send('pong')}catch{}}else ws.close(1008,'Unsupported message')}
 webSocketClose(ws:WebSocket,code:number){try{ws.close(code,'Closed')}catch{}}
 webSocketError(ws:WebSocket){try{ws.close(1011,'Disconnected')}catch{}}
}
