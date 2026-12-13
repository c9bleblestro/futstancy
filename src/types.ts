/** Interfaces mínimas do D1 para não depender de SDK no runtime. */
export interface Statement {
  bind(...args: (string | number | null)[]): Statement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes?: number } }>;
}
export interface Database {
  prepare(sql: string): Statement;
  batch(statements: Statement[]): Promise<{ meta: { changes?: number } }[]>;
}
export interface Env {
  DB: Database;
  WORLD_LIVE?: {idFromName(name:string):unknown;get(id:unknown):{fetch(req:Request):Promise<Response>}};
  DISCORD_PUBLIC_KEY: string;
  DISCORD_APPLICATION_ID?: string;
  DISCORD_BOT_TOKEN?: string;
  PREFIX_GATEWAY_SECRET?: string;
  ACTIVITY_CLIENT_SECRET?: string;
  WORLD_STAFF_IDS?: string;
  RPC_ENABLED?: string;
  RPC_CLIENT_ID?: string;
  RPC_CLIENT_SECRET?: string;
  RPC_REDIRECT_URI?: string;
  RPC_ENCRYPTION_KEY?: string;
  RPC_TEST_USERS?: string;
  RPC_SCOPE?: string;
}
export interface Option {
  name: string;
  type: number;
  value?: string | number;
  options?: Option[];
}
export interface Interaction {
  type: number;
  id: string;
  application_id?: string;
  token?: string;
  guild_id?: string;
  member?: { permissions?:string; nick?:string|null; avatar?:string|null; user?: { id: string; username: string; global_name?:string|null; avatar?:string|null } };
  user?: { id: string; username: string; global_name?:string|null; avatar?:string|null };
  data?: { name?: string; options?: Option[]; custom_id?: string; values?: string[]; components?: { type?: number; component?: { type?: number; custom_id?: string; value?: string }; components?: { type?: number; custom_id?: string; value?: string }[] }[] };
}
export interface Account {
  user_id: string;
  coins: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  last_claim_ms: number | null;
  last_daily_ms: number | null;
}
export interface CardRow { id: string; owner_id: string; player_key: string; acquired_ms: number; edition: string; tier: string; }
export interface LineupRow { slot: number; id: string; player_key: string; edition: string; tier: string; }
export interface MatchRow { id: string; home_id: string; away_id: string; status: string; created_ms: number; expires_ms: number; score_home: number | null; score_away: number | null; }
export interface ListingRow { id: string; card_id: string; seller_id: string; price: number; status: string; player_key: string; edition: string; tier: string; }
