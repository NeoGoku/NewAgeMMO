import fs from 'node:fs'; import { GameStoreBusyError, type Store } from './store';
import type { Character } from '@nam/shared';
import { PostgresOsmCache } from './osm-store-pg';
import { WriteOrder } from './write-order';
import type { AccountDb, AccountRow } from './accounts';
export class PgStore implements Store, AccountDb {
  kind = 'postgres'; pool: any; private writes = new WriteOrder();
  osmCache?: PostgresOsmCache;
  private nextOsmPrune = 0;
  constructor(private url: string, private accountDatabase = false) {}
  async init() { const pg = await import('pg'); this.pool = new (pg.default || pg).Pool({
      connectionString: this.url, max: 8, keepAlive: true,
      ...(this.accountDatabase && {
        onConnect: (client: import('pg').ClientBase) => client.query('set search_path = nam_game, extensions, public'),
      }),
    });
    if (this.accountDatabase) {
      // Keep exactly one authoritative simulation attached to this database.
      const owner = await this.pool.connect();
      const lock = await owner.query('select pg_try_advisory_lock(1828254631, 20261202) as acquired');
      if (!lock.rows[0].acquired) {
        owner.release();
        await this.pool.end();
        throw new GameStoreBusyError('Ein Spielserver ist bereits mit dieser Datenbank verbunden.');
      }
      owner.on('error', () => process.exit(1));
      await owner.query('create schema if not exists nam_game');
      await owner.query('revoke all on schema nam_game from public, anon, authenticated');
      const auth = await owner.query("select to_regclass('auth.sessions') as sessions");
      if (!auth.rows[0].sessions) throw new Error('DATABASE_URL verweist auf keine Supabase-Auth-Datenbank.');
      owner.on('error', () => process.exit(1));
      await owner.query('create schema if not exists extensions');
      await owner.query(`do $$
        begin
          create extension if not exists postgis with schema extensions;
        exception when others then
          raise notice 'PostGIS nicht verfügbar';
        end $$`);
    }
    const sql = fs.readdirSync(new URL('../../../database/migrations', import.meta.url)).filter(f => f.endsWith('.sql')).sort();
    await this.pool.query('create table if not exists schema_migrations (name text primary key, applied_at timestamptz default now())');
    for (const f of sql) { const done = await this.pool.query('select 1 from schema_migrations where name=$1', [f]); if (done.rowCount) continue; await this.pool.query(fs.readFileSync(new URL('../../../database/migrations/' + f, import.meta.url), 'utf8')); await this.pool.query('insert into schema_migrations(name) values($1)', [f]); console.log('[db] Migration angewendet:', f); }
    if (this.accountDatabase) {
      await this.pool.query(`
        alter table nam_game.docs enable row level security;
        alter table nam_game.docs add column if not exists owner_id uuid
          generated always as (case coll when 'chars' then (data->>'accountId')::uuid
            when 'accounts' then (data->>'id')::uuid end) stored references auth.users(id) on delete cascade;
        create index if not exists docs_owner_idx on nam_game.docs(owner_id) where owner_id is not null;
        create unique index if not exists docs_char_account_slot_idx
          on nam_game.docs ((data->>'accountId'), (data->>'slot')) where coll = 'chars';
        alter table nam_game.geo_objects enable row level security;
        alter table nam_game.audit_log enable row level security;
        alter table nam_game.schema_migrations enable row level security;
        alter table nam_game.osm_regions enable row level security;
        alter table nam_game.osm_points enable row level security;
        alter table nam_game.osm_region_points enable row level security;
        revoke all on all tables in schema nam_game from public, anon, authenticated;
      `);
      await this.pool.query(fs.readFileSync(new URL('../../../database/account/001_player_accounts.sql', import.meta.url), 'utf8'));
    }
    this.osmCache = new PostgresOsmCache(this.pool, () => this.hasGis());
    this.pruneOsm();
  }
  async legacyStorageRetired() {
    const result = await this.pool.query(`
      select to_regclass('public.cloud_characters') is null
         and to_regclass('public.cloud_profiles') is null
         and to_regprocedure('public.cloud_push_character(text,bigint,jsonb,text,text,integer)') is null as ready
    `);
    return result.rows[0].ready === true;
  }
  /** Gültige Auth-Sitzung eines über den Spielserver registrierten Kontos; sonst null. */
  async sessionAccount(userId: string, sessionId: string): Promise<{ username: string; legacyEmail?: string } | null> {
    const result = await this.pool.query(
      `select a.username, a.legacy_email from auth.sessions s join nam_game.player_accounts a on a.user_id = s.user_id
        where s.user_id = $1 and s.id = $2 and (s.not_after is null or s.not_after > now())`,
      [userId, sessionId],
    );
    const row = result.rows[0];
    return row ? { username: row.username, legacyEmail: row.legacy_email ?? undefined } : null;
  }
  private account = (r: any): AccountRow | null => r ? { userId: r.user_id, username: r.username, loginEmail: r.login_email } : null;
  async findByKey(key: string) { return this.account((await this.pool.query('select * from nam_game.player_accounts where username_key = $1', [key])).rows[0]); }
  async findByLegacyEmail(email: string) { return this.account((await this.pool.query('select * from nam_game.player_accounts where lower(legacy_email) = $1', [email])).rows[0]); }
  async findByUserId(userId: string) { return this.account((await this.pool.query('select * from nam_game.player_accounts where user_id = $1', [userId])).rows[0]); }
  async createAccount(a: { userId: string; username: string; key: string; email: string; password: string }): Promise<'ok' | 'taken'> {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      await client.query(
        `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
           created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
         values ('00000000-0000-0000-0000-000000000000', $1, 'authenticated', 'authenticated', $2, crypt($3, gen_salt('bf', 10)), now(),
           '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')`, [a.userId, a.email, a.password]);
      await client.query(
        `insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
         values (gen_random_uuid(), $1::uuid, $1::text, jsonb_build_object('sub', $1::text, 'email', $2::text, 'email_verified', true), 'email', now(), now(), now())`, [a.userId, a.email]);
      await client.query('insert into nam_game.player_accounts (user_id, username, username_key, login_email) values ($1, $2, $3, $4)', [a.userId, a.username, a.key, a.email]);
      await client.query('commit');
      return 'ok';
    } catch (error: any) {
      await client.query('rollback').catch(() => undefined);
      if (error?.code === '23505') return 'taken';
      console.error('account_create_failed', error?.code, String(error?.message).slice(0, 200));
      throw Object.assign(new Error('Konto konnte nicht angelegt werden (' + (error?.code ?? 'db') + ').'), { status: 500 });
    } finally { client.release(); }
  }
  async replaceCodes(userId: string, hashes: string[]) {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      await client.query('delete from nam_game.recovery_codes where user_id = $1', [userId]);
      for (const hash of hashes) await client.query('insert into nam_game.recovery_codes (user_id, code_hash) values ($1, $2)', [userId, hash]);
      await client.query('commit');
    } catch (error) { await client.query('rollback').catch(() => undefined); throw error; } finally { client.release(); }
  }
  async consumeCode(userId: string, hash: string) {
    return (await this.pool.query('delete from nam_game.recovery_codes where user_id = $1 and code_hash = $2', [userId, hash])).rowCount === 1;
  }
  async countCodes(userId: string) { return Number((await this.pool.query('select count(*) as n from nam_game.recovery_codes where user_id = $1', [userId])).rows[0].n); }
  async setPassword(userId: string, password: string) {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      await client.query("update auth.users set encrypted_password = crypt($2, gen_salt('bf', 10)), updated_at = now() where id = $1", [userId, password]);
      await client.query('delete from auth.sessions where user_id = $1', [userId]); // alle Geräte müssen sich neu anmelden
      await client.query('commit');
    } catch (error) { await client.query('rollback').catch(() => undefined); throw error; } finally { client.release(); }
  }
  async get(c: string, id: string) { const r = await this.pool.query('select data from docs where coll=$1 and id=$2', [c, id]); return r.rows[0]?.data ?? null; }
  async put(c: string, id: string, doc: any) { const data = JSON.stringify(doc); await this.writes.run(c === 'chars' ? c : JSON.stringify([c, id]), () => this.pool.query('insert into docs(coll,id,data,updated_at) values($1,$2,$3,now()) on conflict (coll,id) do update set data=$3, updated_at=now()', [c, id, data])); }
  async putCharacters(characters: readonly Character[]) {
    const data = JSON.stringify(characters);
    await this.writes.run('chars', () => this.pool.query(`
      insert into docs (coll, id, data, updated_at)
      select 'chars', document->>'id', document, now()
      from jsonb_array_elements($1::jsonb) document
      on conflict (coll, id) do update set data = excluded.data, updated_at = now()
    `, [data]));
  }
  async del(c: string, id: string) { await this.writes.run(c === 'chars' ? c : JSON.stringify([c, id]), () => this.pool.query('delete from docs where coll=$1 and id=$2', [c, id])); }
  async all(c: string) { const r = await this.pool.query('select data from docs where coll=$1', [c]); return r.rows.map((x: any) => x.data); }
  geoUpsert(id: string, kind: string, lat: number, lon: number, data: any = {}) { void this.hasGis().then(g => g ? this.pool.query('insert into geo_objects(id,kind,geom,data) values($1,$2,ST_SetSRID(ST_MakePoint($4,$3),4326)::geography,$5) on conflict (id) do update set geom=excluded.geom, data=excluded.data, updated_at=now()', [id, kind, lat, lon, JSON.stringify(data)]) : this.pool.query('insert into geo_objects(id,kind,lat,lon,data) values($1,$2,$3,$4,$5) on conflict (id) do update set lat=excluded.lat, lon=excluded.lon, data=excluded.data, updated_at=now()', [id, kind, lat, lon, JSON.stringify(data)])).catch((e: any) => console.error('geoUpsert', e.message)); }
  geoDel(id: string) { void this.pool.query('delete from geo_objects where id=$1', [id]).catch(() => {}); }
  private gis: boolean | null = null; async hasGis() { if (this.gis === null) { const r = await this.pool.query("select 1 from pg_extension where extname='postgis'"); this.gis = !!r.rowCount; } return this.gis; }
  /** Objekte im Umkreis (Meter) – mit PostGIS per ST_DWithin (GiST-Index). */
  async geoNear(kind: string, lat: number, lon: number, m: number) { if (await this.hasGis()) { const r = await this.pool.query('select id, ST_Y(geom::geometry) as lat, ST_X(geom::geometry) as lon, data from geo_objects where kind=$1 and ST_DWithin(geom, ST_SetSRID(ST_MakePoint($3,$2),4326)::geography, $4)', [kind, lat, lon, m]); return r.rows; } const r = await this.pool.query('select id, lat, lon, data from geo_objects where kind=$1 and abs(lat-$2)<$4/111000.0 and abs(lon-$3)<$4/70000.0', [kind, lat, lon, m]); return r.rows; }
  private pruneOsm() {
    if (!this.osmCache || Date.now() < this.nextOsmPrune) return;
    this.nextOsmPrune = Date.now() + 3600e3;
    void this.osmCache.prune().catch(error => console.warn('osm_cache_prune', String(error)));
  }
  async flush() { await this.writes.drain(); this.pruneOsm(); }
  async backup() { return 'Bitte pg_dump verwenden (scripts/backup.sh)'; }
}
export function makeAccountStore() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error('DATABASE_URL für den Supabase-Spielstand fehlt.');
  return new PgStore(url, true);
}
