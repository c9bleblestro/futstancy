import type {Database} from './types.ts';
export const EDITIONS_OS=[
 {key:'orbit',name:'Orbit',tag:'Founders / 001',rarity:'Rara',cap:50,price:450,color:'#a8b6ff'},
 {key:'miso',name:'Miso',tag:'Founders / 002',rarity:'Épica',cap:20,price:850,color:'#ffb69e'},
 {key:'noir',name:'Noir',tag:'Founders / 003',rarity:'Lendária',cap:5,price:1400,color:'#e6d49e'},
] as const;
export const THEMES={midnight:{name:'Midnight',color:0x9b8cf2},mint:{name:'Mint',color:0x65e3b4},rose:{name:'Rose',color:0xe5a0b8},amber:{name:'Amber',color:0xe4b66a}} as const;
export type Theme=keyof typeof THEMES;
export type Figure={id:string;edition:string;serial:number;owner_id:string;price:number|null;listing_id:string|null;mint_id:string};
const schemas=[
 'CREATE TABLE IF NOT EXISTS os_figures(id TEXT PRIMARY KEY, edition TEXT NOT NULL, serial INTEGER NOT NULL, owner_id TEXT NOT NULL REFERENCES users(user_id), price INTEGER CHECK(price BETWEEN 100 AND 200000), listing_id TEXT UNIQUE, mint_id TEXT NOT NULL UNIQUE, mint_price INTEGER NOT NULL CHECK(mint_price>0), UNIQUE(edition,serial))',
 'CREATE INDEX IF NOT EXISTS os_figures_owner ON os_figures(owner_id)',
 'CREATE TRIGGER IF NOT EXISTS os_mint_pay AFTER INSERT ON os_figures BEGIN UPDATE users SET coins=coins-NEW.mint_price WHERE user_id=NEW.owner_id; END',
 'CREATE TRIGGER IF NOT EXISTS os_sale_pay AFTER UPDATE OF owner_id ON os_figures WHEN OLD.owner_id<>NEW.owner_id BEGIN UPDATE users SET coins=coins-OLD.price WHERE user_id=NEW.owner_id; UPDATE users SET coins=coins+CAST(OLD.price*95/100 AS INTEGER) WHERE user_id=OLD.owner_id; END',
];
const initialized=new WeakMap<Database,Promise<unknown>>();
export async function ensureOs(db:Database){
 let p=initialized.get(db);
 if(!p){p=db.batch(schemas.map(sql=>db.prepare(sql))).catch(e=>{initialized.delete(db);throw e;});initialized.set(db,p);}
 await p;
}
const rand=()=>crypto.randomUUID().replace(/-/g,'').slice(0,16);
export const definition=(key:string)=>EDITIONS_OS.find(e=>e.key===key);
export async function getTheme(db:Database,uid:string):Promise<Theme>{
 const row=await db.prepare('SELECT value FROM bot_settings WHERE key=?').bind('os_theme:'+uid).first<{value:string}>();
 return row&&Object.hasOwn(THEMES,row.value)?row.value as Theme:'midnight';
}
export async function setTheme(db:Database,uid:string,theme:string){
 if(!Object.hasOwn(THEMES,theme))return false;
 await db.prepare('INSERT INTO bot_settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind('os_theme:'+uid,theme).run();return true;
}
export async function stock(db:Database){
 await ensureOs(db);const rows=await db.prepare('SELECT edition,COUNT(*) AS n FROM os_figures GROUP BY edition').all<{edition:string;n:number}>();
 return EDITIONS_OS.map(e=>({...e,sold:rows.results.find(r=>r.edition===e.key)?.n??0}));
}
export async function mint(db:Database,uid:string,key:string,request:string){
 const e=definition(key);if(!e)return false;await ensureOs(db);
 // Single statement + trigger: serial, cap, debit and ownership commit together.
 const r=await db.prepare('INSERT OR IGNORE INTO os_figures(id,edition,serial,owner_id,mint_id,mint_price) SELECT ?,?,COALESCE((SELECT MAX(serial) FROM os_figures WHERE edition=?),0)+1,?,?,? WHERE (SELECT COUNT(*) FROM os_figures WHERE edition=?)<? AND EXISTS(SELECT 1 FROM users WHERE user_id=? AND coins>=?) AND NOT EXISTS(SELECT 1 FROM os_figures WHERE edition=? AND owner_id=?)').bind(rand(),key,key,uid,request,e.price,key,e.cap,uid,e.price,key,uid).run();
 return (r.meta.changes??0)>0;
}
export async function figures(db:Database,uid:string,page=0){
 await ensureOs(db);return (await db.prepare('SELECT * FROM os_figures WHERE owner_id=? ORDER BY edition,serial LIMIT 8 OFFSET ?').bind(uid,page*8).all<Figure>()).results;
}
export async function figureCount(db:Database,uid:string){
 await ensureOs(db);return (await db.prepare('SELECT COUNT(*) AS n FROM os_figures WHERE owner_id=?').bind(uid).first<{n:number}>())?.n??0;
}
export async function listed(db:Database,page=0){
 await ensureOs(db);return (await db.prepare('SELECT * FROM os_figures WHERE price IS NOT NULL ORDER BY price,id LIMIT 8 OFFSET ?').bind(page*8).all<Figure>()).results;
}
export async function figure(db:Database,id:string){
 await ensureOs(db);return db.prepare('SELECT * FROM os_figures WHERE id=?').bind(id).first<Figure>();
}
export async function listFigure(db:Database,uid:string,id:string,price:number){
 if(!Number.isInteger(price)||price<100||price>200000)return false;await ensureOs(db);
 return ((await db.prepare('UPDATE os_figures SET price=?,listing_id=? WHERE id=? AND owner_id=? AND price IS NULL').bind(price,rand(),id,uid).run()).meta.changes??0)>0;
}
export async function cancelFigure(db:Database,uid:string,id:string){
 await ensureOs(db);return ((await db.prepare('UPDATE os_figures SET price=NULL,listing_id=NULL WHERE id=? AND owner_id=? AND price IS NOT NULL').bind(id,uid).run()).meta.changes??0)>0;
}
export async function buyFigure(db:Database,uid:string,id:string,listing:string){
 await ensureOs(db);
 return ((await db.prepare('UPDATE os_figures SET owner_id=?,price=NULL,listing_id=NULL WHERE id=? AND listing_id=? AND owner_id<>? AND price IS NOT NULL AND EXISTS(SELECT 1 FROM users WHERE user_id=? AND coins>=os_figures.price)').bind(uid,id,listing,uid,uid).run()).meta.changes??0)>0;
}
