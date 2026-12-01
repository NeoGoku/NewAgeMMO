import { useState } from 'react';
import { ITEMS } from '@nam/game-data';
import { ENCHANTS, SOCKET_MAX, parseGem, type ItemInst } from '@nam/shared';
import { useS } from '../store';
import { call } from '../game';
/** Schmiede am Gegenstand: Edelsteine sockeln, Sockel bohren, verzaubern, Affixe neu würfeln, sperren. Preise zeigt der Server in der Fehlermeldung; hier die Vorabschätzung. */
export function Forge({ it, onDone }: { it: ItemInst; onDone: () => void }) {
  const c = useS(s => s.char)!; const d = ITEMS[it.id]; const [msg, setMsg] = useState(''); const [ench, setEnch] = useState('flame');
  if (!['weapon', 'armor', 'accessory'].includes(d.type)) return null;
  const gems = c.inventory.filter(i => parseGem(i.id)); const free = it.sock?.some(x => x === null);
  const run = async (t: string, extra: object = {}) => { const r: any = await call(t, { uid: it.uid, ...extra }); setMsg(r ? 'Erledigt' : ''); };
  const gold = (n: number) => `${Math.round(n).toLocaleString('de')} G`;
  return <details className="card col"><summary><b>Schmiede</b> · Sockel {it.sock?.filter(Boolean).length ?? 0}/{it.sock?.length ?? 0}</summary>
    <div className="col" style={{ gap: 4, marginTop: 6 }}>
      {free && <div className="xs">Edelstein einsetzen: <div className="row wrap">{gems.length ? gems.map(g => <button key={g.uid} className="btn sm" onClick={() => run('socketGem', { gem: g.uid })}>{ITEMS[g.id].name} ×{g.qty}</button>) : <span className="dim">keine Edelsteine</span>}</div></div>}
      {it.sock?.map((g, i) => g && <button key={i} className="btn sm" onClick={() => run('unsocket', { idx: i })}>{ITEMS[g].name} entfernen ({gold(100 + d.lvl * 12)})</button>)}
      {(it.sock?.length ?? 0) < SOCKET_MAX && <button className="btn sm" onClick={() => run('drill')}>Sockel bohren ({gold(300 + d.price * .35 + (it.sock?.length || 0) * 1500)} + Edelsteine)</button>}
      <div className="row wrap"><select value={ench} onChange={e => setEnch(e.target.value)}>{Object.entries(ENCHANTS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}</select>
        <button className="btn sm" onClick={() => run('enchant', { ench })}>Verzaubern ({gold(150 + d.lvl * 45)} + Essenz)</button></div>
      {it.rar >= 1 && <button className="btn sm" onClick={() => run('rerollAffixes')}>Affixe neu würfeln ({gold(200 + d.price * .25)} + Essenz)</button>}
      <button className="btn sm" onClick={() => run('lockItem')}>{it.lock ? 'Entsperren' : 'Sperren (vor Zerlegen/Zerstören schützen)'}</button>
      {msg && <span className="xs ok">{msg}</span>}<span className="hidden">{String(!!onDone)}</span></div></details>;
}
