import { ITEMS } from '@nam/game-data';
import { AFFIXES, AFFIX_MAX, ENCHANTS, SOCKET_MAX, affixValue, parseGem, gemId, type ItemInst } from '@nam/shared';
import { H } from './handlers';
import { sys } from './state';
import { invAdd, invCount, invRemove, recalc, isEquip, mailOverflow } from './chars';
const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
const find = (p: any, uid: string): { it: ItemInst; worn: boolean } | undefined => {
  const a = p.c.inventory.find((i: ItemInst) => i.uid === uid); if (a) return { it: a, worn: false };
  const b = (Object.values(p.c.equipment) as ItemInst[]).find(i => i?.uid === uid); return b ? { it: b, worn: true } : undefined;
};
const gearOnly = (it: ItemInst) => isEquip(it.id) && ['weapon', 'armor', 'accessory'].includes(ITEMS[it.id].type);
const give = (p: any, id: string, n: number) => { const left = invAdd(p.c, id, n); if (left > 0) mailOverflow(p.c, id, left); };
const ess = (id: string) => `m_ess_${Math.min(9, ITEMS[id].tier)}`;
/** Kosten je Vorgang – zentral, damit Client und Server dieselben Zahlen nennen. */
export const forgeCost = (it: ItemInst, op: 'drill' | 'enchant' | 'reroll' | 'unsocket') => {
  const d = ITEMS[it.id];
  switch (op) {
    case 'drill': return { gold: Math.round(300 + d.price * .35 + (it.sock?.length || 0) * 1500), mat: `m_gem_${Math.min(9, d.tier)}`, n: 3 + (it.sock?.length || 0) * 2 };
    case 'enchant': return { gold: Math.round(150 + d.lvl * 45), mat: ess(it.id), n: 4 + Math.floor(d.lvl / 25) };
    case 'reroll': return { gold: Math.round(200 + d.price * .25), mat: ess(it.id), n: 6 + it.rar * 2 };
    default: return { gold: Math.round(100 + d.lvl * 12), mat: '', n: 0 };
  }
};
const pay = (p: any, c: { gold: number; mat: string; n: number }): string | null => {
  if (p.c.gold < c.gold) return `Benötigt ${c.gold} Gold`; if (c.n && invCount(p.c, c.mat) < c.n) return `Material fehlt: ${ITEMS[c.mat].name} x${c.n}`;
  p.c.gold -= c.gold; if (c.n) invRemove(p.c, c.mat, c.n); p.dirty = true; return null;
};
/** Edelstein in einen freien Sockel setzen. */
H.socketGem = (p, m) => {
  const f = find(p, S(m.uid, 40)); if (!f || !gearOnly(f.it)) return 'Nicht sockelbar'; const g = p.c.inventory.find((i: ItemInst) => i.uid === S(m.gem, 40));
  if (!g || !parseGem(g.id)) return 'Kein Edelstein'; const idx = f.it.sock?.findIndex(x => x === null) ?? -1; if (idx < 0) return 'Kein freier Sockel';
  f.it.sock![idx] = g.id; g.qty--; if (g.qty <= 0) p.c.inventory.splice(p.c.inventory.indexOf(g), 1); p.dirty = true; recalc(p); return { ok: true };
};
H.unsocket = (p, m) => {
  const f = find(p, S(m.uid, 40)); if (!f?.it.sock) return 'Keine Sockel'; const idx = Math.floor(Number(m.idx)); const gem = f.it.sock[idx]; if (!gem) return 'Sockel leer';
  const c = forgeCost(f.it, 'unsocket'); const e = pay(p, c); if (e) return e; f.it.sock[idx] = null; give(p, gem, 1); recalc(p); return { ok: true };
};
/** Zusätzlichen Sockel bohren (max. 3). */
H.drill = (p, m) => {
  const f = find(p, S(m.uid, 40)); if (!f || !gearOnly(f.it)) return 'Nicht sockelbar'; const n = f.it.sock?.length || 0; if (n >= SOCKET_MAX) return 'Maximale Sockelzahl erreicht';
  const e = pay(p, forgeCost(f.it, 'drill')); if (e) return e; f.it.sock = [...(f.it.sock || []), null]; recalc(p); return { ok: true, sockets: n + 1 };
};
H.enchant = (p, m) => {
  const f = find(p, S(m.uid, 40)); if (!f || !gearOnly(f.it)) return 'Nicht verzauberbar'; const k = S(m.ench, 20); if (!ENCHANTS[k]) return 'Unbekannte Verzauberung';
  if (f.it.ench === k) return 'Bereits verzaubert'; const e = pay(p, forgeCost(f.it, 'enchant')); if (e) return e; f.it.ench = k; recalc(p); sys(p, `${ITEMS[f.it.id].name} ist nun mit ${ENCHANTS[k].name} verzaubert.`, 'loot'); return { ok: true };
};
/** Affixe neu auswürfeln (Seltenheit bleibt, Anzahl = Seltenheit). */
H.rerollAffixes = (p, m) => {
  const f = find(p, S(m.uid, 40)); if (!f || !gearOnly(f.it) || f.it.rar < 1) return 'Nur Ausrüstung ab „Ungewöhnlich“'; const e = pay(p, forgeCost(f.it, 'reroll')); if (e) return e;
  const pool = [...AFFIXES], n = Math.min(AFFIX_MAX, f.it.rar), d = ITEMS[f.it.id]; f.it.aff = [];
  for (let i = 0; i < n; i++) { const a = pool.splice(Math.floor(Math.random() * pool.length), 1)[0]; f.it.aff.push([a.k, affixValue(a.k, d.lvl, Math.random())]); }
  recalc(p); return { ok: true };
};
H.fuseGem = (p, m) => {
  const id = S(m.id, 40), g = parseGem(id); if (!g || g.grade >= 5) return 'Nicht verschmelzbar'; if (invCount(p.c, id) < 3) return 'Benötigt 3 gleiche Edelsteine';
  const cost = 200 * g.grade * g.grade; if (p.c.gold < cost) return `Benötigt ${cost} Gold`; p.c.gold -= cost; invRemove(p.c, id, 3); give(p, gemId(g.kind, g.grade + 1), 1); p.dirty = true; return { ok: true };
};
H.lockItem = (p, m) => { const f = find(p, S(m.uid, 40)); if (!f) return 'Fehlt'; f.it.lock = !f.it.lock; p.dirty = true; return { lock: f.it.lock }; };
/** Zerlegen: nicht angelegte, nicht gesperrte Ausrüstung → Essenzen/Barren, Edelsteine kommen zurück. Atomar; max. 60 Stück. */
H.dismantle = (p, m) => {
  const uids: string[] = Array.isArray(m.uids) ? m.uids.slice(0, 60).map((u: any) => S(u, 40)) : []; if (!uids.length) return 'Nichts ausgewählt';
  const out: Record<string, number> = {}; let n = 0;
  for (const u of new Set(uids)) {
    const it = p.c.inventory.find((i: ItemInst) => i.uid === u); if (!it || it.lock || !gearOnly(it) || it.id.startsWith('l_') || it.id.startsWith('lw_')) continue;
    const d = ITEMS[it.id], t = Math.min(9, d.tier); p.c.inventory.splice(p.c.inventory.indexOf(it), 1); n++;
    const add = (id: string, q: number) => { if (ITEMS[id] && q > 0) out[id] = (out[id] || 0) + q; };
    add(`m_ess_${t}`, 1 + it.rar * 2 + (it.plus || 0)); add(d.style === 'cloth' ? `i_cloth_${t}` : `i_ingot_${t}`, 1 + Math.floor(it.rar / 2));
    if (it.rar >= 2 && Math.random() < .25 + it.rar * .1) add(`m_gem_${t}`, 1);
    for (const g of it.sock || []) if (g) add(g, 1);
  }
  if (!n) return 'Nichts zerlegbar (gesperrt, angelegt oder legendär)';
  for (const [id, q] of Object.entries(out)) give(p, id, q); p.dirty = true;
  sys(p, `${n} Gegenstände zerlegt: ${Object.entries(out).map(([id, q]) => `${ITEMS[id].name} x${q}`).join(', ')}`, 'loot'); return { n, out };
};
