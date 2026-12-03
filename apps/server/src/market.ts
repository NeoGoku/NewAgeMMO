import { saveCharacterDocument } from './character-save';
import { BAL, RARITY_MULT, type ItemInst } from '@nam/shared';
import { ITEMS, RECIPES, PROFS } from '@nam/game-data';
import { G, now, uid, send, sys, type Player, type Listing } from './state';
import { H } from './handlers';
import { guildObjectiveAdd } from './guild-ops';
import { progress } from './progress-hooks';
import { takeUid, giveInst, invCount, invRemove, mkItem, isEquip } from './chars';
const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
const save = (l: Listing) => G.store.put('market', l.id, l); const drop = (l: Listing) => { G.market.delete(l.id); G.store.del('market', l.id); };
function payMail(sellerId: string, subject: string, gold: number, items: ItemInst[] = []) { const c = G.chars.get(sellerId); if (!c) return; c.mail.push({ id: uid('ml'), from: 'Markt', subject, gold, items, t: now() }); const o = G.players.get(sellerId); if (o?.online) { send(o, { t: 'char', c }); sys(o, `Post: ${subject}`, 'loot'); } else saveCharacterDocument(c); }
/** Marktregeln (Server-Wahrheit; Client zeigt dieselben Werte). */
export const MARKET = { deposit: .02, remoteFee: .03, hubs: ['aurelia_market', 'port_nocturne'], stats: 24, pageSize: 20, maxMine: 15 };
interface SaleStat { prices: number[]; n: number }
const stats = new Map<string, SaleStat>();
let statsDirty = false;
const unitOf = (l: Listing) => (l.item ? Math.max(1, Math.ceil(l.price / l.item.qty)) : l.price);
function recordSale(id: string, unit: number, qty: number) {
  const s = stats.get(id) ?? { prices: [], n: 0 };
  s.prices.push(unit); if (s.prices.length > MARKET.stats) s.prices.shift();
  s.n += qty; stats.set(id, s); statsDirty = true;
}
export async function restoreMarketStats() {
  stats.clear();
  const doc = await G.store.get<{ items: Record<string, SaleStat> }>('marketstats', 'all');
  for (const [id, s] of Object.entries(doc?.items ?? {})) if (ITEMS[id] && Array.isArray(s.prices)) stats.set(id, { prices: s.prices.filter(Number.isFinite).slice(-MARKET.stats), n: Number(s.n) || 0 });
}
export function saveMarketStats() { if (!statsDirty) return; statsDirty = false; void G.store.put('marketstats', 'all', { items: Object.fromEntries(stats) }).catch(() => { statsDirty = true; }); }
const avg = (a: number[]) => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0;
export function priceInfo(id: string) {
  const it = ITEMS[id]; if (!it) return undefined;
  const s = stats.get(id);
  const asks = [...G.market.values()].filter(l => l.item?.id === id).map(unitOf);
  const bids = [...G.market.values()].filter(l => l.kind === 'order' && l.want?.id === id).map(l => l.price);
  return { id, name: it.name, npc: it.price, tradable: it.tradable,
    sales: s ? { n: s.n, avg: avg(s.prices), min: Math.min(...s.prices), max: Math.max(...s.prices), last: s.prices[s.prices.length - 1] } : null,
    ask: asks.length ? Math.min(...asks) : null, bid: bids.length ? Math.max(...bids) : null, listings: asks.length, orders: bids.length };
}
const hub = (p: Player) => MARKET.hubs.includes(p.loc);
const saleFee = (l: Listing, paid: number) => l.kind === 'ah' ? Math.floor(paid * (BAL.auctionFee + (l.remote ? MARKET.remoteFee : 0))) : 0;

export function marketExpire() {
  const t = now();
  for (const l of [...G.market.values()]) if (l.expires < t) {
    drop(l);
    if (l.item) payMail(l.seller, `Abgelaufen: ${ITEMS[l.item.id].name}`, 0, [l.item]);
    else if (l.kind === 'order') payMail(l.seller, 'Auftrag abgelaufen', l.price * l.want!.qty);
  }
  saveMarketStats();
}
const craftInfo = (p: Player, id: string) => {
  const r = RECIPES['r_' + id];
  return r ? { prof: PROFS.find(x => x.id === r.prof)?.name ?? r.prof, lvl: r.lvl, mine: p.c.prof[r.prof]?.lvl ?? 1, hidden: !!r.hidden } : null;
};
const view = (l: Listing, p?: Player) => {
  const id = l.item?.id ?? l.want?.id, s = id ? stats.get(id) : undefined, a = s ? avg(s.prices) : 0, unit = unitOf(l);
  return { id: l.id, kind: l.kind, seller: l.sellerName, sellerId: l.seller, item: l.item, price: l.price, unit, qty: l.item?.qty ?? l.want?.qty ?? 0, want: l.want, minRar: l.minRar, note: l.note, expires: l.expires,
    avg: a || null, npc: id ? ITEMS[id].price : 0, deal: !a ? null : unit <= a * .85 ? 'low' : unit >= a * 1.25 ? 'high' : 'fair', remote: l.remote, craft: p && id ? craftInfo(p, id) : null };
};
H.market = (p, m) => {
  const kind = S(m.kind, 6); let list = [...G.market.values()].filter(l => l.kind === kind);
  if (kind === 'stall' && m.seller) list = list.filter(l => l.seller === S(m.seller));
  const q = S(m.q, 20).toLowerCase(); if (q) list = list.filter(l => (l.item && ITEMS[l.item.id].name.toLowerCase().includes(q)) || (l.want && ITEMS[l.want.id].name.toLowerCase().includes(q)));
  const type = S(m.type, 12); if (type) list = list.filter(l => l.item && ITEMS[l.item.id].type === type);
  list.sort((a, b) => unitOf(a) - unitOf(b));
  send(p, { t: 'market', kind, list: list.slice(0, 80).map(l => view(l, p)), mine: [...G.market.values()].filter(l => l.seller === p.id).map(l => view(l, p)),
    stalls: kind === 'stall' ? [...new Set([...G.market.values()].filter(l => l.kind === 'stall').map(l => l.seller))].map(id => ({ id, name: G.chars.get(id)?.name })) : undefined });
};
const NUM = (v: unknown, a: number, b: number, d: number) => { const x = Number(v); return Number.isFinite(x) ? Math.max(a, Math.min(b, Math.floor(x))) : d; };
/** Suche mit Filtern, Sortierung und Seiten. Wirkt auf Auktionshaus, Verkaufsstände und Auftragstafel. */
H.marketSearch = (p, m) => {
  const kind = S(m.kind, 6); if (!['ah', 'stall', 'order'].includes(kind)) return 'Ungültige Marktart';
  const q = S(m.q, 24).toLowerCase(), type = S(m.type, 12), slot = S(m.slot, 10), cls = S(m.cls, 16);
  const minRar = NUM(m.minRar, 0, 4, 0), minLvl = NUM(m.minLvl, 0, 100, 0), maxLvl = NUM(m.maxLvl, 0, 100, 100), maxUnit = NUM(m.maxUnit, 0, 1e9, 0);
  let list = [...G.market.values()].filter(l => l.kind === kind);
  if (kind === 'stall' && m.seller) list = list.filter(l => l.seller === S(m.seller));
  list = list.filter(l => {
    const id = l.item?.id ?? l.want?.id; const d = id ? ITEMS[id] : undefined; if (!d) return false;
    if (q && !d.name.toLowerCase().includes(q)) return false;
    if (type && d.type !== type) return false;
    if (slot && d.slot !== slot) return false;
    if (cls && d.cls !== cls) return false;
    if (minRar && (l.item ? l.item.rar < minRar : (l.minRar ?? 0) < minRar)) return false;
    if (d.lvl < minLvl || d.lvl > maxLvl) return false;
    if (maxUnit && unitOf(l) > maxUnit) return false;
    if (m.craftable === true && !RECIPES['r_' + id]) return false;
    if (m.mine === true && l.seller !== p.id) return false;
    return true;
  });
  const sort = S(m.sort, 8), dir = m.dir === 'desc' ? -1 : 1;
  const key = (l: Listing) => sort === 'new' ? -l.created : sort === 'exp' ? l.expires : sort === 'rar' ? -(l.item?.rar ?? l.minRar ?? 0) : sort === 'total' ? l.price : kind === 'order' ? -unitOf(l) : unitOf(l);
  list.sort((a, b) => dir * (key(a) - key(b)) || a.created - b.created);
  const pages = Math.max(1, Math.ceil(list.length / MARKET.pageSize)), page = Math.min(pages - 1, NUM(m.page, 0, 9999, 0));
  return { kind, total: list.length, page, pages, list: list.slice(page * MARKET.pageSize, (page + 1) * MARKET.pageSize).map(l => view(l, p)), fee: BAL.auctionFee, remoteFee: MARKET.remoteFee, deposit: MARKET.deposit, atHub: hub(p) };
};
H.marketInfo = (p, m) => priceInfo(S(m.id, 40)) ?? 'Unbekannter Gegenstand';

H.marketPost = (p, m) => {
  const kind = S(m.kind, 6); const price = Math.floor(Number(m.price)); if (!(price >= 1 && price <= 1e9)) return 'Ungültiger Preis';
  if (kind === 'stall' && p.loc !== 'aurelia_market') return 'Stände gibt es nur im Marktviertel';
  const mine = [...G.market.values()].filter(l => l.seller === p.id); if (mine.length >= (kind === 'stall' ? 20 : MARKET.maxMine)) return 'Zu viele aktive Angebote';
  if (kind === 'order') {
    const id = S(m.want, 40); if (!ITEMS[id]) return 'Unbekannter Gegenstand'; if (!ITEMS[id].tradable) return 'Dieser Gegenstand ist nicht handelbar';
    const qty = NUM(m.qty, 1, 999, 1), minRar = isEquip(id) ? NUM(m.minRar, 0, 4, 0) : 0;
    if (isEquip(id) && qty > 20) return 'Maximal 20 Ausrüstungsstücke je Auftrag';
    const total = price * qty; if (!Number.isSafeInteger(total) || total > 1e10) return 'Auftragssumme zu hoch';
    if (p.c.gold < total) return 'Nicht genug Gold (Belohnung wird hinterlegt)';
    p.c.gold -= total;
    const l: Listing = { id: uid('o'), kind: 'order', seller: p.id, sellerName: p.c.name, price, want: { id, qty }, minRar, note: S(m.note, 60) || undefined, expires: now() + 72 * 3600e3, created: now() };
    G.market.set(l.id, l); save(l); p.dirty = true; saveCharacterDocument(p.c); return;
  }
  if (kind !== 'ah' && kind !== 'stall') return 'Ungültig';
  const it0 = p.c.inventory.find(i => i.uid === S(m.uid)); if (!it0 || !ITEMS[it0.id].tradable) return 'Nicht handelbar';
  if (it0.lock) return 'Gesperrte Gegenstände können nicht verkauft werden';
  const qty = NUM(m.qty, 1, it0.qty, 1);
  const deposit = kind === 'ah' ? Math.max(1, Math.floor(price * MARKET.deposit)) : 0;
  if (p.c.gold < deposit) return `Nicht genug Gold für die Einstellgebühr (${deposit})`;
  const it = takeUid(p.c.inventory, it0.uid, qty)!; p.c.gold -= deposit;
  const l: Listing = { id: uid('l'), kind, seller: p.id, sellerName: p.c.name, item: it, price, deposit: deposit || undefined, remote: kind === 'ah' && !hub(p) || undefined,
    expires: now() + (kind === 'stall' ? 7 * 864e5 : NUM(m.hours, 1, 72, 24) * 3600e3), created: now() };
  G.market.set(l.id, l); save(l); p.dirty = true; saveCharacterDocument(p.c);
  return { listed: l.id, deposit, remote: !!l.remote };
};
H.marketBuy = (p, m) => {
  const l = G.market.get(S(m.id)); if (!l || l.kind === 'order' || !l.item) return 'Angebot nicht mehr verfügbar';
  if (l.seller === p.id) return 'Eigenes Angebot';
  if (l.kind === 'stall' && p.loc !== 'aurelia_market') return 'Nur im Marktviertel';
  const stack = l.item.qty, qty = m.qty === undefined ? stack : NUM(m.qty, 1, stack, 0);
  if (qty < 1) return 'Ungültige Menge';
  if (qty < stack && ITEMS[l.item.id].stack <= 1) return 'Ausrüstung wird nur ganz verkauft';
  const unit = unitOf(l), pay = qty === stack ? l.price : Math.min(l.price - 1, unit * qty);
  if (!(pay >= 1) || p.c.gold < pay) return 'Nicht genug Gold';
  const part: ItemInst = qty === stack ? l.item : { ...l.item, uid: uid('i'), qty };
  if (!giveInst(p.c, part)) return 'Inventar voll';
  p.c.gold -= pay;
  const id = l.item.id, fee = saleFee(l, pay);
  const refund = l.deposit ? (qty === stack ? l.deposit : Math.floor(l.deposit * qty / stack)) : 0;
  if (qty === stack) drop(l);
  else { l.item = { ...l.item, qty: stack - qty }; l.price -= pay; if (l.deposit) l.deposit -= refund; save(l); }
  recordSale(id, Math.max(1, Math.round(pay / qty)), qty);
  payMail(l.seller, `Verkauft: ${ITEMS[id].name}${qty > 1 ? ' ×' + qty : ''}`, pay - fee + refund);
  guildObjectiveAdd(p, 'trade', 1); progress(p, 'trade', id); const sellerP = G.players.get(l.seller); if (sellerP) { guildObjectiveAdd(sellerP, 'trade', 1); progress(sellerP, 'trade', id); }
  p.dirty = true; saveCharacterDocument(p.c);
  return { bought: id, qty, paid: pay };
};
H.marketCancel = (p, m) => {
  const l = G.market.get(S(m.id)); if (!l || l.seller !== p.id) return 'Nicht möglich';
  if (l.item) { if (!giveInst(p.c, l.item)) return 'Inventar voll'; } else p.c.gold += l.price * l.want!.qty;
  drop(l); p.dirty = true; saveCharacterDocument(p.c);
};
/** Auftrag (ganz oder teilweise) erfüllen. Ausrüstung wird per `uids` übergeben und muss die Mindestseltenheit erfüllen. */
H.orderFill = (p, m) => {
  const l = G.market.get(S(m.id)); if (!l || l.kind !== 'order' || !l.want) return 'Auftrag nicht mehr verfügbar';
  if (l.seller === p.id) return 'Eigener Auftrag';
  const want = l.want, d = ITEMS[want.id]; if (!d?.tradable) return 'Dieser Gegenstand ist nicht handelbar';
  const n = m.qty === undefined ? want.qty : NUM(m.qty, 1, want.qty, 0); if (n < 1) return 'Ungültige Menge';
  const delivered: ItemInst[] = [];
  if (isEquip(want.id)) {
    const uids = Array.isArray(m.uids) ? [...new Set<string>(m.uids.map((u: unknown) => S(u)))] : [];
    if (uids.length !== n) return `Wähle genau ${n} Gegenstand/Gegenstände`;
    const picks = uids.map(u => p.c.inventory.find(i => i.uid === u));
    if (picks.some(i => !i || i.id !== want.id || i.rar < (l.minRar ?? 0) || i.lock)) return 'Gegenstände erfüllen die Anforderung nicht (Art, Seltenheit, gesperrt)';
    for (const u of uids) delivered.push(takeUid(p.c.inventory, u, 1)!);
  } else {
    if (invCount(p.c, want.id) < n) return 'Nicht genug Gegenstände';
    invRemove(p.c, want.id, n); delivered.push(mkItem(want.id, n));
  }
  const pay = l.price * n;
  p.c.gold += pay;
  want.qty -= n;
  if (want.qty <= 0) drop(l); else save(l);
  recordSale(want.id, l.price, n);
  payMail(l.seller, `Auftrag erfüllt: ${d.name}${n > 1 ? ' ×' + n : ''}`, 0, delivered);
  guildObjectiveAdd(p, 'trade', 1); progress(p, 'trade', want.id); const buyerP = G.players.get(l.seller); if (buyerP) { guildObjectiveAdd(buyerP, 'trade', 1); progress(buyerP, 'trade', want.id); }
  p.dirty = true; saveCharacterDocument(p.c);
  return { filled: n, paid: pay };
};
void RARITY_MULT;
