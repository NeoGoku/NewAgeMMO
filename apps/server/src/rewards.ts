import { send, type Player } from './state';
/**
 * Belohnungsübersicht: sammelt alle Gewinne eines synchronen Ablaufs (Kampf, Ernte, Auftrag) und sendet sie danach einmal als
 * `reward`-Nachricht. Es sind die tatsächlich gutgeschriebenen Serverwerte; der Client zeigt sie nur an und fragt nie nach.
 */
interface Acc { src: string; exp: number; gold: number; items: { id: string; name: string; rar: number; qty: number }[]; prof: Record<string, number>; plv: Record<string, number>; level?: number; prestige?: number }
const pending = new WeakMap<Player, Acc>();
export function rewardNote(p: Player, n: { src?: string; exp?: number; gold?: number; item?: { id: string; name: string; rar: number; qty: number }; prof?: [string, number]; plv?: [string, number]; level?: number; prestige?: number }) {
  let a = pending.get(p);
  if (!a) {
    a = { src: '', exp: 0, gold: 0, items: [], prof: {}, plv: {} }; pending.set(p, a);
    queueMicrotask(() => { pending.delete(p); if (a!.exp || a!.gold || a!.items.length || Object.keys(a!.prof).length || a!.level) send(p, { t: 'reward', at: Date.now(), ...a }); });
  }
  if (n.src && !a.src) a.src = n.src;
  if (n.exp) a.exp += n.exp; if (n.gold) a.gold += n.gold;
  if (n.item) { const same = a.items.find(i => i.id === n.item!.id && i.rar === n.item!.rar); if (same) same.qty += n.item.qty; else a.items.push({ ...n.item }); }
  if (n.prof) a.prof[n.prof[0]] = (a.prof[n.prof[0]] ?? 0) + n.prof[1];
  if (n.plv) a.plv[n.plv[0]] = n.plv[1];
  if (n.level) a.level = n.level; if (n.prestige) a.prestige = n.prestige;
}
