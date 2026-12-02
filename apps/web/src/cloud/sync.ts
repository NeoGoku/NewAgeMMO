import { net } from '../net'; import { state, set, toast } from '../store';
import { auth, cloudConfig, db, deviceId, CloudError, consumeAuthHash, loadSession, storeSession, LS, type Session } from './supabase';
/** Cloud-Abgleich je Charakter: Versionsnummer (rev) je Charakter, lokale Prüfsumme, Konflikterkennung ohne stilles Überschreiben. Offline wird lokal weitergespielt; beim nächsten Abgleich wird nachgeholt. */
export const SCHEMA = 1;
export interface Conflict { id: string; name: string; local: Summary; cloud: Summary }
export interface Summary { level: number; gold: number; playtime: number; loc: string; at: number; device?: string }
export interface CloudOnly { id: string; name: string; level: number; at: string }
export interface CloudState { email: string; uid: string; status: 'aus' | 'bereit' | 'sync' | 'offline' | 'fehler'; msg: string; last: number; conflicts: Conflict[]; cloudOnly: CloudOnly[]; recovery: boolean }
export const cloud: CloudState = { email: loadSession()?.email ?? '', uid: loadSession()?.uid ?? '', status: loadSession() ? 'bereit' : 'aus', msg: '', last: Number(LS('nam.cloud.last') || 0), conflicts: [], cloudOnly: [], recovery: false };
const subs = new Set<() => void>(); let ver = 0;
const upd = (p: Partial<CloudState>) => { Object.assign(cloud, p); ver++; subs.forEach(f => f()); };
import { useSyncExternalStore } from 'react';
export const useCloud = () => { useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => ver); return cloud; };

const stable = (v: any): any => Array.isArray(v) ? v.map(stable) : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map(k => [k, stable(v[k])])) : v;
export async function sha256(text: string) { const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))); return [...b].map(x => x.toString(16).padStart(2, '0')).join(''); }
/** Geräteabhängige Felder (lokales Konto, Platz) gehören nicht in die Cloud-Prüfsumme. */
const norm = (e: any) => { const { accountId: _a, slot: _s, ...char } = e.char; return { v: SCHEMA, char, ...(e.house ? { house: e.house } : {}) }; };
const summary = (c: any, device?: string): Summary => ({ level: c.level, gold: c.gold, playtime: Math.round(c.playtime || 0), loc: c.loc, at: c.lastSeen || 0, device });
type Meta = Record<string, { rev: number; sum: string }>;
const metaKey = (uid: string) => 'nam.cloud.meta.' + uid;
const loadMeta = (uid: string): Meta => { try { return JSON.parse(LS(metaKey(uid)) || '{}'); } catch { return {}; } };
const saveMeta = (uid: string, m: Meta) => LS(metaKey(uid), JSON.stringify(m));

let session = loadSession(); let running = false; let backoff = 0; let nextAt = 0;
async function fresh(): Promise<Session | null> {
  const cfg = cloudConfig(); if (!cfg || !session) return null;
  if (session.exp - Date.now() < 90_000) {
    try { session = await auth.refresh(cfg, session); storeSession(session); }
    catch (e) { if (e instanceof CloudError && !e.offline) { session = null; storeSession(null); upd({ status: 'aus', email: '', uid: '', msg: 'Die Cloud-Sitzung ist abgelaufen. Bitte erneut anmelden.' }); } else throw e; }
  }
  return session;
}
const inLocalAccount = () => (state.screen === 'chars' || state.screen === 'game') && state.conn === 'ok';
export async function syncNow(force = false): Promise<void> {
  const cfg = cloudConfig(); if (!cfg || !session || running || !inLocalAccount()) return;
  if (!force && Date.now() < nextAt) return;
  running = true; upd({ status: 'sync', msg: '' });
  try {
    const s = await fresh(); if (!s) return;
    const ex = await net.req('cloudExport'); if (ex.t === 'err') throw new Error(ex.err);
    const entries: any[] = ex.entries; const remote = await db.list(cfg, s); const rmap = new Map(remote.map(r => [r.char_id, r]));
    const meta = loadMeta(s.uid); const local = new Map<string, any>(entries.map(e => [e.char.id, e]));
    const conflicts: Conflict[] = [], cloudOnly: CloudOnly[] = [], toImport: any[] = [], over: string[] = [], imports: { id: string; rev: number; sum: string }[] = [];
    for (const [id, e] of local) {
      const body = norm(e), sum = await sha256(JSON.stringify(stable(body))), m = meta[id], r = rmap.get(id);
      if (!r) { const res = await db.push(cfg, s, { id, base: 0, payload: body, sum, device: deviceId(), schema: SCHEMA }); if (res.ok) meta[id] = { rev: res.rev, sum }; continue; }
      if (r.checksum === sum) { meta[id] = { rev: r.rev, sum }; continue; }
      if (m && r.rev === m.rev) { const res = await db.push(cfg, s, { id, base: r.rev, payload: body, sum, device: deviceId(), schema: SCHEMA }); if (res.ok) meta[id] = { rev: res.rev, sum }; else conflicts.push({ id, name: e.char.name, local: summary(e.char), cloud: summary(r.payload.char, r.device_id) }); continue; }
      if (m && sum === m.sum) { toImport.push({ ...r.payload }); over.push(id); imports.push({ id, rev: r.rev, sum: r.checksum }); continue; }
      conflicts.push({ id, name: e.char.name, local: summary(e.char), cloud: summary(r.payload.char, r.device_id) });
    }
    for (const r of remote) {
      if (local.has(r.char_id)) continue;
      if (meta[r.char_id]) cloudOnly.push({ id: r.char_id, name: r.payload?.char?.name ?? r.char_id, level: r.payload?.char?.level ?? 0, at: r.updated_at });
      else if (r.schema_ver > SCHEMA) upd({ msg: 'Ein Cloud-Charakter stammt aus einer neueren Spielversion. Bitte aktualisieren.' });
      else { toImport.push({ ...r.payload }); imports.push({ id: r.char_id, rev: r.rev, sum: r.checksum }); }
    }
    if (toImport.length) {
      const res = await net.req('cloudImport', { entries: toImport.map(p => ({ char: p.char, ...(p.house ? { house: p.house } : {}) })), overwrite: over, schema: SCHEMA });
      if (res.t === 'err') throw new Error(res.err);
      const ok = new Set<string>(res.imported); for (const i of imports) if (ok.has(i.id)) meta[i.id] = { rev: i.rev, sum: i.sum };
      const bad = (res.skipped as { id: string; reason: string }[]).filter(x => !(x.reason === 'Lokaler Stand vorhanden'));
      if (bad.length) upd({ msg: bad.map(b => `${b.id.slice(0, 6)}: ${b.reason}`).join(' · ') });
      if (ok.size) { set({ chars: res.chars }); toast(`${ok.size} Charakter(e) aus der Cloud übernommen`, 'ok'); }
    }
    saveMeta(s.uid, meta); backoff = 0; nextAt = 0; LS('nam.cloud.last', String(Date.now()));
    upd({ status: conflicts.length ? 'fehler' : 'bereit', conflicts, cloudOnly, last: Date.now(), msg: conflicts.length ? 'Konflikt: Auf mehreren Geräten wurde gespielt. Bitte wähle den Stand.' : cloud.msg });
  } catch (e) {
    backoff = Math.min(600_000, (backoff || 5000) * 2); nextAt = Date.now() + backoff;
    upd({ status: e instanceof CloudError && e.offline ? 'offline' : 'fehler', msg: e instanceof Error ? e.message : 'Unbekannter Fehler' });
  } finally { running = false; }
}
export async function resolve(id: string, keep: 'local' | 'cloud') {
  const cfg = cloudConfig(); if (!cfg || !session) return; const s = await fresh(); if (!s) return;
  try {
    const remote = (await db.list(cfg, s)).find(r => r.char_id === id); const meta = loadMeta(s.uid);
    if (keep === 'cloud') {
      if (!remote) return; const res = await net.req('cloudImport', { entries: [{ char: remote.payload.char, ...(remote.payload.house ? { house: remote.payload.house } : {}) }], overwrite: [id], schema: SCHEMA });
      if (res.t === 'err') throw new Error(res.err); if (!res.imported.includes(id)) throw new Error(res.skipped?.[0]?.reason ?? 'Nicht übernommen'); set({ chars: res.chars }); meta[id] = { rev: remote.rev, sum: remote.checksum };
    } else {
      const ex = await net.req('cloudExport'); const e = ex.entries.find((x: any) => x.char.id === id); if (!e) return; const body = norm(e), sum = await sha256(JSON.stringify(stable(body)));
      const res = await db.push(cfg, s, { id, base: remote?.rev ?? 0, payload: body, sum, device: deviceId(), schema: SCHEMA }); if (!res.ok) throw new Error('Die Cloud wurde inzwischen erneut geändert. Bitte erneut synchronisieren.'); meta[id] = { rev: res.rev, sum };
    }
    saveMeta(s.uid, meta); upd({ conflicts: cloud.conflicts.filter(c => c.id !== id), msg: '' }); toast('Stand übernommen', 'ok'); void syncNow(true);
  } catch (e) { upd({ msg: e instanceof Error ? e.message : 'Fehler' }); }
}
export async function restoreFromCloud(id: string) { const cfg = cloudConfig(); if (!cfg || !session) return; const s = await fresh(); if (!s) return; const meta = loadMeta(s.uid); delete meta[id]; saveMeta(s.uid, meta); await syncNow(true); }
export async function deleteFromCloud(id: string) { const cfg = cloudConfig(); if (!cfg || !session) return; const s = await fresh(); if (!s) return; try { await db.remove(cfg, s, id); const meta = loadMeta(s.uid); delete meta[id]; saveMeta(s.uid, meta); upd({ cloudOnly: cloud.cloudOnly.filter(c => c.id !== id) }); } catch (e) { upd({ msg: e instanceof Error ? e.message : 'Fehler' }); } }

/* ---------- Anmeldung ---------- */
const setSession = (s: Session | null) => { session = s; storeSession(s); upd({ email: s?.email ?? '', uid: s?.uid ?? '', status: s ? 'bereit' : 'aus', conflicts: [], cloudOnly: [], msg: '' }); };
export async function cloudSignIn(email: string, password: string): Promise<string | null> { const cfg = cloudConfig(); if (!cfg) return 'Die Cloud ist nicht eingerichtet.'; try { setSession(await auth.signIn(cfg, email.trim(), password)); return null; } catch (e) { return e instanceof Error ? e.message : 'Fehler'; } }
export async function cloudSignUp(email: string, password: string): Promise<{ err?: string; confirm?: boolean }> { const cfg = cloudConfig(); if (!cfg) return { err: 'Die Cloud ist nicht eingerichtet.' }; if (password.length < 8) return { err: 'Das Passwort braucht mindestens 8 Zeichen.' }; try { const r = await auth.signUp(cfg, email.trim(), password); if (r.session) setSession(r.session); return { confirm: r.needsConfirm }; } catch (e) { return { err: e instanceof Error ? e.message : 'Fehler' }; } }
export async function cloudRecover(email: string): Promise<string | null> { const cfg = cloudConfig(); if (!cfg) return 'Die Cloud ist nicht eingerichtet.'; try { await auth.recover(cfg, email.trim()); return null; } catch (e) { return e instanceof Error ? e.message : 'Fehler'; } }
export async function cloudResend(email: string): Promise<string | null> { const cfg = cloudConfig(); if (!cfg) return 'Die Cloud ist nicht eingerichtet.'; try { await auth.resend(cfg, email.trim()); return null; } catch (e) { return e instanceof Error ? e.message : 'Fehler'; } }
export async function cloudSignOut() { const cfg = cloudConfig(); if (cfg && session) await auth.signOut(cfg, session); setSession(null); }
let recoveryToken = '';
export async function cloudSetNewPassword(password: string): Promise<string | null> { const cfg = cloudConfig(); if (!cfg || !recoveryToken) return 'Der Wiederherstellungslink ist abgelaufen. Bitte neu anfordern.'; if (password.length < 8) return 'Das Passwort braucht mindestens 8 Zeichen.'; try { await auth.setPassword(cfg, recoveryToken, password); recoveryToken = ''; upd({ recovery: false, msg: 'Passwort geändert. Du kannst dich jetzt anmelden.' }); return null; } catch (e) { return e instanceof Error ? e.message : 'Fehler'; } }
/** Beim Start: Bestätigungs- und Wiederherstellungslinks auswerten, Takt für den Abgleich starten. */
export function startCloud() {
  const h = consumeAuthHash();
  if (h?.type === 'recovery') { recoveryToken = h.token; upd({ recovery: true }); set({ screen: 'cloud' as any }); }
  else if (h?.token && (h.type === 'signup' || h.type === 'email_change' || h.type === 'magiclink')) { toast('E-Mail bestätigt. Du kannst dich jetzt in der Cloud anmelden.', 'ok'); }
  setInterval(() => { void syncNow(); }, 60_000);
  addEventListener('online', () => { nextAt = 0; void syncNow(true); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { nextAt = 0; void syncNow(true); } });
}
export const kick = () => { nextAt = 0; setTimeout(() => void syncNow(true), 300); };
