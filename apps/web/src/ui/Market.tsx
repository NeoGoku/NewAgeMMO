import { useEffect, useRef, useState } from 'react';
import { ITEMS, RECIPES } from '@nam/game-data';
import { RARITY_COLORS, type ItemInst } from '@nam/shared';
import { set, useS, state } from '../store'; import { call } from '../game'; import { audio } from '../audio';
import { Win, ItemSlot, Tabs, fmt, fmtT, useTick, Icon } from './kit';

const RARS = ['Alle', 'Ungewöhnlich+', 'Selten+', 'Episch+', 'Legendär'];
const TYPES: [string, string][] = [['', 'Alle Arten'], ['weapon', 'Waffen'], ['armor', 'Rüstung'], ['accessory', 'Schmuck'], ['material', 'Material'], ['consumable', 'Verbrauch'], ['furniture', 'Möbel'], ['egg', 'Eier']];
const DEAL: Record<string, [string, string]> = { low: ['günstig', 'ok'], fair: ['fair', 'dim'], high: ['teuer', 'err'] };
const isEquip = (id: string) => ['weapon', 'armor', 'accessory'].includes(ITEMS[id]?.type);

interface Result { kind: string; total: number; page: number; pages: number; list: any[]; fee: number; remoteFee: number; deposit: number; atHub: boolean }

/** Auktionshaus, Verkaufsstände und Auftragstafel: Suche, Filter, Teilkäufe, Preisinfo, Gebühren und Aufträge mit Menge. */
export function MarketPanel() {
  const c = useS(s => s.char)!; const sel0 = useS(s => s.selected);
  const [tab, setTab] = useState<string>(sel0?.tab || 'ah');
  const [f, setF] = useState({ q: '', type: '', minRar: 0, maxUnit: 0, craftable: false, mine: false, sort: 'unit', dir: 'asc', page: 0 });
  const [res, setRes] = useState<Result | null>(null); const [busy, setBusy] = useState(false);
  const [qtys, setQtys] = useState<Record<string, number>>({}); const [picks, setPicks] = useState<Record<string, string[]>>({});
  const [pick, setPick] = useState(''); const [qty, setQty] = useState(1); const [unit, setUnit] = useState(1); const [hours, setHours] = useState(24);
  const [want, setWant] = useState(''); const [wantQ, setWantQ] = useState(''); const [oQty, setOQty] = useState(1); const [oUnit, setOUnit] = useState(10); const [oRar, setORar] = useState(0); const [note, setNote] = useState('');
  const [info, setInfo] = useState<any>(null);
  useTick(1000);
  const seq = useRef(0);
  const search = async (patch: Partial<typeof f> = {}) => {
    const next = { ...f, ...patch }; setF(next);
    if (tab === 'mail') return;
    const my = ++seq.current; setBusy(true);
    const r = await call('marketSearch', { kind: tab, q: next.q, type: next.type, minRar: next.minRar, maxUnit: next.maxUnit || undefined, craftable: next.craftable || undefined, mine: next.mine || undefined, sort: next.sort, dir: next.dir, page: next.page }, true);
    if (my === seq.current) { setBusy(false); setRes(r as Result | null); }
  };
  useEffect(() => { setPick(''); setInfo(null); void search({ page: 0 }); }, [tab]);
  const it = c.inventory.find(i => i.uid === pick);
  useEffect(() => { const id = tab === 'order' ? want : it?.id; if (!id) { setInfo(null); return; } let on = true; void call('marketInfo', { id }, true).then(r => on && setInfo(r)); return () => { on = false; }; }, [pick, want, tab]);
  const wantList = Object.values(ITEMS).filter(i => i.tradable && (!wantQ || i.name.toLowerCase().includes(wantQ.toLowerCase()))).slice(0, 60);
  const fee = res?.fee ?? .05, remote = res ? !res.atHub : false, remoteFee = res?.remoteFee ?? .03, dep = res?.deposit ?? .02;
  const total = Math.max(1, Math.floor(unit * qty)), deposit = Math.max(1, Math.floor(total * dep)), net = Math.floor(total * (1 - fee - (remote ? remoteFee : 0)));
  const reload = () => search();
  const buy = async (l: any) => {
    const n = Math.max(1, Math.min(l.qty, qtys[l.id] ?? l.qty));
    const r = await call('marketBuy', { id: l.id, qty: n }); if (r) audio.sfx('coin'); void reload();
  };
  const fill = async (l: any) => {
    const equip = isEquip(l.want.id), n = equip ? (picks[l.id]?.length ?? 0) : Math.max(1, Math.min(l.qty, qtys[l.id] ?? l.qty));
    if (equip && !n) return;
    const r = await call('orderFill', { id: l.id, qty: n, ...(equip ? { uids: picks[l.id] } : {}) }); if (r) { audio.sfx('coin'); setPicks(x => ({ ...x, [l.id]: [] })); } void reload();
  };
  const owned = (id: string) => c.inventory.filter(i => i.id === id).reduce((s, i) => s + i.qty, 0);
  return <Win title="Markt" icon="💰" onClose={() => set({ panel: null, selected: null })} w={860}>
    <Tabs tabs={[['ah', 'Auktionshaus'], ['stall', 'Verkaufsstände'], ['order', 'Aufträge'], ['mail', `Post (${c.mail.length})`]]} v={tab} set={k => setTab(k)} />
    {tab === 'mail' ? <div className="col">{c.mail.length ? c.mail.map(ml => <div key={ml.id} className="card row"><div className="grow"><b>{ml.subject}</b><div className="xs dim">von {ml.from}</div></div>{ml.gold > 0 && <span className="gold">🪙 {ml.gold}</span>}{ml.items.map(i => <ItemSlot key={i.uid} it={i} size={40} />)}<button className="btn sm pri" onClick={async () => { const r = await call('mailClaim', { id: ml.id }); if (r) audio.sfx('coin'); }}>Abholen</button></div>) : <div className="dim">Keine Post. Verkaufserlöse, Lieferungen und abgelaufene Angebote landen hier.</div>}</div> : <>
      <div className="row wrap" data-testid="market-filters">
        <input type="text" placeholder="Suchen…" value={f.q} style={{ maxWidth: 170 }} onChange={e => setF({ ...f, q: e.target.value })} onKeyDown={e => e.key === 'Enter' && search({ page: 0 })} />
        <select value={f.type} onChange={e => search({ type: e.target.value, page: 0 })} style={{ maxWidth: 120 }}>{TYPES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        <select value={f.minRar} onChange={e => search({ minRar: +e.target.value, page: 0 })} style={{ maxWidth: 120 }}>{RARS.map((l, i) => <option key={i} value={i}>{l}</option>)}</select>
        <input type="number" min={0} placeholder="max. Stückpreis" value={f.maxUnit || ''} style={{ maxWidth: 110 }} onChange={e => setF({ ...f, maxUnit: Math.max(0, +e.target.value) })} onBlur={() => search({ page: 0 })} />
        <label className="xs"><input type="checkbox" checked={f.craftable} onChange={e => search({ craftable: e.target.checked, page: 0 })} /> herstellbar</label>
        <label className="xs"><input type="checkbox" checked={f.mine} onChange={e => search({ mine: e.target.checked, page: 0 })} /> meine</label>
        <select value={f.sort + ':' + f.dir} onChange={e => { const [sort, dir] = e.target.value.split(':'); void search({ sort, dir, page: 0 }); }} style={{ maxWidth: 150 }}>
          <option value="unit:asc">Stückpreis ↑</option><option value="unit:desc">Stückpreis ↓</option><option value="new:asc">Neueste</option><option value="exp:asc">Läuft bald ab</option><option value="rar:desc">Seltenheit</option><option value="total:asc">Gesamtpreis ↑</option></select>
        <button className="btn sm" onClick={() => search({ page: 0 })}>Suchen</button><span className="grow" /><span className="gold">🪙 {fmt(c.gold)}</span></div>
      <div className="col scroll" style={{ maxHeight: 250, marginTop: 6 }} data-testid="market-list">{busy && !res && <div className="dim">Lade…</div>}
        {(res?.kind === tab ? res.list : []).map((l: any) => { const id = l.item?.id ?? l.want.id, d = ITEMS[id]; const mine = l.sellerId === c.id; const n = Math.max(1, Math.min(l.qty, qtys[l.id] ?? l.qty)); const deal = l.deal && DEAL[l.deal];
          return <div key={l.id} className="card row wrap" style={{ padding: 5 }}>
            {l.item ? <ItemSlot it={l.item} size={44} /> : <div className="slot" style={{ width: 44, height: 44 }}><Icon shape={d.icon.shape} color={d.icon.color} size={36} /></div>}
            <div className="grow" style={{ minWidth: 150 }}><b style={{ color: l.item ? RARITY_COLORS[l.item.rar as 0] : undefined }}>{l.item ? d.name : `Gesucht: ${d.name} ×${l.qty}`}</b>{l.item && l.qty > 1 && ` ×${l.qty}`}
              <div className="xs dim">{l.seller} · läuft {fmtT(l.expires - Date.now())}{l.remote ? ' · Fernhandel' : ''}{l.minRar ? ` · mind. ${RARS[l.minRar].replace('+', '')}` : ''}{l.note ? ` · „${l.note}“` : ''}</div>
              <div className="xs">{l.avg ? <span className="dim">Ø {fmt(l.avg)} </span> : <span className="dim">kein Verlauf </span>}{deal && <span className={deal[1]}>{deal[0]}</span>}{l.craft && <span className="dim"> · herstellbar ({l.craft.prof} {l.craft.lvl}{l.craft.mine < l.craft.lvl ? `, du: ${l.craft.mine}` : ''})</span>}{l.npc > 0 && <span className="dim"> · Händler {l.npc}</span>}</div></div>
            <div style={{ textAlign: 'right' }}><b className="gold">{fmt(l.unit)} 🪙</b><div className="xs dim">{l.qty > 1 ? `je Stück · ${fmt(l.price)} gesamt` : ''}</div></div>
            {mine ? <button className="btn sm dng" onClick={async () => { await call('marketCancel', { id: l.id }); void reload(); }}>Zurückziehen</button>
              : l.want ? (isEquip(l.want.id)
                ? <><select value="" style={{ maxWidth: 150 }} onChange={e => { const u = e.target.value; if (u) setPicks(x => ({ ...x, [l.id]: [...new Set([...(x[l.id] ?? []), u])] })); }}><option value="">Gegenstand wählen ({picks[l.id]?.length ?? 0})</option>{c.inventory.filter((i: ItemInst) => i.id === l.want.id && i.rar >= (l.minRar ?? 0) && !i.lock && !(picks[l.id] ?? []).includes(i.uid)).map((i: ItemInst) => <option key={i.uid} value={i.uid}>{['Normal', 'Ungew.', 'Selten', 'Episch', 'Legendär'][i.rar]}{i.plus ? ` +${i.plus}` : ''}</option>)}</select><button className="btn sm pri" disabled={!(picks[l.id]?.length)} onClick={() => fill(l)}>Liefern</button></>
                : <><input type="number" min={1} max={l.qty} value={n} style={{ maxWidth: 64 }} onChange={e => setQtys({ ...qtys, [l.id]: +e.target.value })} /><button className="btn sm pri" disabled={owned(l.want.id) < 1} title={`Du besitzt ${owned(l.want.id)}`} onClick={() => fill(l)}>Liefern ({fmt(l.unit * Math.min(n, owned(l.want.id)))} 🪙)</button></>)
              : <>{l.qty > 1 && ITEMS[id].stack > 1 && <input type="number" min={1} max={l.qty} value={n} style={{ maxWidth: 64 }} onChange={e => setQtys({ ...qtys, [l.id]: +e.target.value })} />}<button className="btn sm pri" disabled={c.gold < (n === l.qty ? l.price : Math.min(l.price - 1, l.unit * n))} onClick={() => buy(l)}>Kaufen ({fmt(n === l.qty ? l.price : Math.min(l.price - 1, l.unit * n))} 🪙)</button></>}</div>; })}
        {res && res.kind === tab && !res.list.length && <div className="dim">Keine Treffer. Passe Suche oder Filter an.</div>}</div>
      {res && res.pages > 1 && <div className="row" style={{ justifyContent: 'center' }}><button className="btn sm" disabled={res.page <= 0} onClick={() => search({ page: res.page - 1 })}>‹</button><span className="xs">Seite {res.page + 1}/{res.pages} · {res.total} Treffer</span><button className="btn sm" disabled={res.page >= res.pages - 1} onClick={() => search({ page: res.page + 1 })}>›</button></div>}
      <div className="hr" /><b className="sm">{tab === 'order' ? 'Auftrag erstellen – die Belohnung wird hinterlegt, Lieferungen kommen per Post' : tab === 'stall' ? 'Verkaufsstand beschicken (nur im Marktviertel, ohne Gebühr)' : 'Gegenstand einstellen'}</b>
      {tab === 'order' ? <div className="col">
        <div className="row wrap"><input type="text" placeholder="Gegenstand suchen…" value={wantQ} style={{ maxWidth: 160 }} onChange={e => setWantQ(e.target.value)} />
          <select value={want} onChange={e => setWant(e.target.value)} style={{ maxWidth: 240 }}><option value="">– wählen –</option>{wantList.map(i => <option key={i.id} value={i.id}>{i.name}</option>)}</select>
          <span className="xs">Menge</span><input type="number" min={1} max={isEquip(want) ? 20 : 999} value={oQty} style={{ maxWidth: 70 }} onChange={e => setOQty(+e.target.value)} />
          <span className="xs">je Stück</span><input type="number" min={1} value={oUnit} style={{ maxWidth: 100 }} onChange={e => setOUnit(+e.target.value)} />
          {want && isEquip(want) && <select value={oRar} onChange={e => setORar(+e.target.value)} style={{ maxWidth: 120 }}>{RARS.map((l, i) => <option key={i} value={i}>{i ? 'mind. ' + l.replace('+', '') : 'jede Seltenheit'}</option>)}</select>}
          <input type="text" placeholder="Hinweis (optional)" maxLength={60} value={note} style={{ maxWidth: 170 }} onChange={e => setNote(e.target.value)} /></div>
        <div className="row wrap"><span className="xs">Hinterlegt: <b className="gold">{fmt(Math.max(1, oUnit) * Math.max(1, oQty))} 🪙</b></span>{info?.sales && <span className="xs dim">Ø Verkaufspreis {fmt(info.sales.avg)} · zuletzt {fmt(info.sales.last)}</span>}{info?.ask && <span className="xs dim">günstigstes Angebot {fmt(info.ask)}</span>}{info?.bid && <span className="xs dim">höchster Auftrag {fmt(info.bid)}</span>}<span className="grow" />
          <button className="btn pri sm" disabled={!want || c.gold < oUnit * oQty} onClick={async () => { const r = await call('marketPost', { kind: 'order', want, qty: oQty, price: oUnit, minRar: oRar, note }); if (r) { setNote(''); void reload(); } }}>Auftrag erstellen</button></div></div>
        : <><div className="grid scroll" style={{ maxHeight: 110 }}>{c.inventory.filter(i => ITEMS[i.id].tradable && !i.lock).map(i => <ItemSlot key={i.uid} it={i} sel={pick === i.uid} onClick={() => { setPick(i.uid); setQty(i.qty); setUnit(Math.max(1, Math.round(ITEMS[i.id].price * (1 + i.rar * .6)))); }} />)}</div>
          {it && <div className="col"><div className="row wrap"><b className="grow sm">{ITEMS[it.id].name}</b>{it.qty > 1 && <><span className="xs">Menge</span><input type="number" style={{ maxWidth: 80 }} min={1} max={it.qty} value={qty} onChange={e => setQty(Math.max(1, Math.min(it.qty, +e.target.value)))} /></>}
            <span className="xs">je Stück</span><input type="number" style={{ maxWidth: 110 }} min={1} value={unit} onChange={e => setUnit(Math.max(1, +e.target.value))} />
            {tab === 'ah' && <select value={hours} onChange={e => setHours(+e.target.value)} style={{ maxWidth: 90 }}>{[6, 12, 24, 48, 72].map(h => <option key={h} value={h}>{h} h</option>)}</select>}
            <button className="btn pri sm" onClick={async () => { const r = await call('marketPost', { kind: tab, uid: pick, qty, price: total, hours }); if (r) { setPick(''); void reload(); } }}>Einstellen</button></div>
            <div className="xs dim" data-testid="market-fees">{tab === 'ah' ? <>Gesamtpreis {fmt(total)} 🪙 · Einstellgebühr {fmt(deposit)} 🪙 (bei Verkauf zurück) · Verkaufsgebühr {Math.round((fee + (remote ? remoteFee : 0)) * 1000) / 10} %{remote ? ' (inkl. Fernhandel +' + Math.round(remoteFee * 100) + ' %, nur an Handelsplätzen entfällt er)' : ''} · du erhältst {fmt(net)} 🪙</> : <>Gesamtpreis {fmt(total)} 🪙 · Stände laufen 7 Tage</>}
              {info?.sales ? ` · Ø ${fmt(info.sales.avg)} (${info.sales.n} verkauft, ${fmt(info.sales.min)}–${fmt(info.sales.max)})` : ' · noch keine Verkäufe'}{info?.ask ? ` · günstigstes Angebot ${fmt(info.ask)}` : ''}{info?.bid ? ` · höchster Auftrag ${fmt(info.bid)}` : ''}</div>
            {RECIPES['r_' + it.id] && <div className="xs dim">Herstellbar: {RECIPES['r_' + it.id].in.map(i => `${ITEMS[i.id].name} ×${i.n}`).join(', ')}</div>}</div>}</>}</>}
  </Win>;
}
void state;
