// Cloud-Abgleich gegen eine Fake-Supabase (gleiche Versionsregeln wie die SQL-Funktion) und den echten Server-Import/Export.
import assert from 'node:assert/strict';
const mem = new Map<string, string>();
Object.assign(globalThis, { window: globalThis, localStorage: { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) },
  location: { protocol: 'https:', hostname: 'x.github.io', port: '', origin: 'https://x.github.io', pathname: '/', search: '', hash: '' }, document: { hidden: false, addEventListener() {} }, addEventListener() {}, history: { replaceState() {} } });
mem.set('nam.cloud.url', 'https://demo.supabase.co'); mem.set('nam.cloud.key', 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ role: 'anon' })).toString('base64url') + '.sig-sig-sig-sig');
// --- Fake-Supabase ---
const rows = new Map<string, any>(); const users: Record<string, string> = { 'a@b.de': 'geheim123' };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status });
globalThis.fetch = (async (url: string, init: any) => {
  const u = new URL(url); const body = init?.body ? JSON.parse(init.body) : {};
  if (u.pathname === '/auth/v1/token') { if (body.password !== users[body.email]) return reply(400, { error_code: 'invalid_credentials' }); return reply(200, { access_token: 't1', refresh_token: 'r1', expires_in: 3600, user: { id: 'u1', email: body.email } }); }
  if (u.pathname === '/rest/v1/cloud_characters') return reply(200, [...rows.values()].map(r => ({ ...r })));
  if (u.pathname === '/rest/v1/rpc/cloud_push_character') {
    const cur = rows.get(body.p_char_id);
    if (!cur) { if (body.p_base_rev !== 0) return reply(200, { ok: false, conflict: true, rev: 0 }); rows.set(body.p_char_id, { char_id: body.p_char_id, rev: 1, checksum: body.p_checksum, payload: body.p_payload, schema_ver: 1, device_id: body.p_device, updated_at: new Date().toISOString() }); return reply(200, { ok: true, rev: 1 }); }
    if (cur.checksum === body.p_checksum && cur.rev === body.p_base_rev) return reply(200, { ok: true, unchanged: true, rev: cur.rev });
    if (cur.rev !== body.p_base_rev) return reply(200, { ok: false, conflict: true, rev: cur.rev });
    Object.assign(cur, { rev: cur.rev + 1, checksum: body.p_checksum, payload: body.p_payload, device_id: body.p_device }); return reply(200, { ok: true, rev: cur.rev });
  }
  return reply(404, {});
}) as any;
await import('../../server/src/core');
const { G } = await import('../../server/src/state'); const { newChar } = await import('../../server/src/chars'); const { makeStore } = await import('../../server/src/store-node');
const { cloudExport, cloudImport } = await import('../../server/src/cloud');
const { net } = await import('../src/net'); const { set } = await import('../src/store'); const sync = await import('../src/cloud/sync'); const sb = await import('../src/cloud/supabase');
process.env.DATA_DIR = (await import('node:fs')).mkdtempSync((await import('node:os')).tmpdir() + '/nam-cloud-'); G.store = makeStore(); await G.store.init();
const acc = { id: 'acc1', name: 'x', hash: '', salt: '', created: 1, tokens: [] } as any;
const look = { gender: 'f', face: 0, hair: 0, body: 0, tattoo: 0, skin: '#eeeeee', hairColor: '#222222' } as const;
const c = newChar('acc1', 'Wolke', 'archer', look); c.slot = 0; G.chars.set(c.id, c);
(net as any).req = async (t: string, o: any) => { if (t === 'cloudExport') return { t: 'x', entries: cloudExport(acc), schema: 1 }; if (t === 'cloudImport') { const r: any = await cloudImport(acc, o.entries, o.overwrite, o.schema); return r.err ? { t: 'err', err: r.err } : { t: 'x', ...r }; } return { t: 'err', err: 'unbekannt' }; };
set({ screen: 'chars', conn: 'ok' } as any);
let ok = 0; const pass = (m: string) => { ok++; console.log('✓', m); };
// Konfigurationsprüfung
assert.match(String(sb.checkConfig('https://x.supabase.co', 'a.' + Buffer.from('{"role":"service_role"}').toString('base64url') + '.c-c-c-c-c-c-c-c-c')), /privilegiert/); assert.match(String(sb.checkConfig('http://x.de', 'k'.repeat(30))), /https/); pass('Privilegierte Schlüssel und unsichere Adressen werden abgelehnt');
assert.match(String(await sync.cloudSignIn('a@b.de', 'falsch')), /falsch/); assert.equal(await sync.cloudSignIn('a@b.de', 'geheim123'), null); pass('Anmeldung: Fehlermeldung auf Deutsch, Erfolg speichert Sitzung');
await sync.syncNow(true); assert.equal(rows.size, 1); assert.equal(rows.get(c.id).rev, 1); assert.equal(rows.get(c.id).payload.char.accountId, undefined); pass('Lokaler Charakter wird hochgeladen (ohne lokale Konto-ID)');
await sync.syncNow(true); assert.equal(rows.get(c.id).rev, 1); pass('Unveränderter Stand erzeugt keine neue Version (Duplikatschutz)');
c.gold += 500; await sync.syncNow(true); assert.equal(rows.get(c.id).rev, 2); pass('Lokale Änderung → neue Cloud-Version');
// Neues Gerät: lokaler Charakter weg, Meta leer
G.chars.delete(c.id); for (const k of [...mem.keys()]) if (k.startsWith('nam.cloud.meta.')) mem.delete(k);
await sync.syncNow(true); const back = G.chars.get(c.id); assert.ok(back && back.gold === c.gold && back.accountId === 'acc1' && back.slot === 0); pass('Frisches Gerät: Charakter wird aus der Cloud übernommen und dem lokalen Konto zugeordnet');
// Cloud-Änderung von anderem Gerät, lokal unverändert → Pull
const r0 = rows.get(c.id); const upd = structuredClone(r0.payload); upd.char.gold = 9999; r0.payload = upd; r0.rev = 3; r0.checksum = 'f'.repeat(64);
await sync.syncNow(true); assert.equal(G.chars.get(c.id)!.gold, 9999); pass('Neuerer Cloud-Stand wird bei unverändertem lokalem Stand geladen');
// Konflikt: beide Seiten geändert
G.chars.get(c.id)!.gold = 1; const r1 = rows.get(c.id); const u2 = structuredClone(r1.payload); u2.char.gold = 7777; r1.payload = u2; r1.rev = 4; r1.checksum = 'e'.repeat(64);
await sync.syncNow(true); assert.equal(sync.cloud.conflicts.length, 1); assert.equal(G.chars.get(c.id)!.gold, 1); pass('Konflikt wird erkannt und nichts überschrieben');
await sync.resolve(c.id, 'cloud'); assert.equal(G.chars.get(c.id)!.gold, 7777); assert.equal(sync.cloud.conflicts.length, 0); pass('Konfliktlösung „Cloud-Stand laden“');
// Validierung: manipulierte Daten werden abgewiesen
const bad: any = await cloudImport(acc, [{ char: { id: 'zzz1', name: 'X', level: 999 } }], [], 1); assert.equal(bad.imported.length, 0); assert.equal(bad.skipped.length, 1); pass('Beschädigte Cloud-Daten werden nicht übernommen');
assert.match(String(((await cloudImport(acc, [], [], 99)) as any).err), /neueren/); pass('Neuere Schema-Version wird abgewiesen');
console.log(`${ok} Cloud-Prüfungen bestanden`); process.exit(0);
