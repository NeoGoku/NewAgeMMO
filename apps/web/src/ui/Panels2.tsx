import React, { useState, useMemo, useRef, useEffect } from 'react';
import { BENCH_PROFS, guildRoomsOnFloor, comfortOf, PET_TRAITS, PET_ABILITY, ITEMS, RECIPES, PROFS, SPECIES, FURN, FURNITURE, ROOM_STYLES, EVO_LEVELS, petExp, trainingReward, LOCS } from '@nam/game-data'; import { BAL, RARITY_MULT, RARITY_COLORS, type ItemInst, type PetInst } from '@nam/shared';
import { state, set, useS, toast } from '../store'; import { act, call, view } from '../game'; import { audio } from '../audio';
import { drawRoom, roomGrid, drawFurniture, drawCharacter, petIconUrl, drawPet } from '../render';
import { roomWallControls, drawRoomControl } from '../render/furniture';
import { Win, ItemSlot, Icon, Bar, Tabs, fmt, fmtT, useTick } from './kit';
import { CraftExtras } from './CraftExtras';
const profNeed = (id: string) => PROFS.find(p => p.id === id)!;
export function CraftPanel() {
  const c = useS(s => s.char)!; const sp = useS(s => s.stationProf); const loc = useS(s => s.loc); useTick(500); const [prof, setProf] = useState(sp || 'smithing'); const [qty, setQty] = useState(1); const [q, setQ] = useState(''); const [tier, setTier] = useState(-1); const [learnedOnly, setLearnedOnly] = useState(true);
  const house = useS(s => s.house);
  const here = LOCS[loc].hotspots.filter(h => h.kind === 'station').map(h => h.prof!);
  const canHere = (prof: string) => house
    ? house.furniture.some((f: any) => f.floor === (house.floor ?? 0) && BENCH_PROFS[f.furn]?.includes(prof)) ||
      (house.kind === 'guild' && guildRoomsOnFloor(house.headquarters ?? 0, house.floor ?? 0).some(room => room.profs.includes(prof)))
    : here.includes(prof);
  const pr = c.prof[prof] || { lvl: 1, exp: 0 }; const pd = profNeed(prof); const recipes = useMemo(() => Object.values(RECIPES).filter(r => r.prof === prof && (!learnedOnly || r.lvl <= pr.lvl) && (!r.hidden || c.known?.includes(r.id)) && (tier < 0 || r.tier === tier) && (!q || r.name.toLowerCase().includes(q.toLowerCase()))).sort((a, b) => a.lvl - b.lvl), [prof, tier, q, learnedOnly, pr.lvl, c.known]);
  const have = (id: string) => c.inventory.filter(i => i.id === id).reduce((s, i) => s + i.qty, 0); const now = Date.now();
  const stash: ItemInst[] = house?.edit && house.furniture.some((f: any) => FURN[f.furn]?.kind === 'chest') ? house.stash ?? [] : [];
  const [fetching, setFetching] = useState(false);
  async function fetchMaterials(recipe: (typeof RECIPES)[string]) {
    setFetching(true);
    try {
      for (const material of recipe.in) {
        let missing = material.n * qty - have(material.id);
        for (const stack of stash.filter(it => it.id === material.id)) {
          if (missing <= 0) break;
          const amount = Math.min(stack.qty, missing);
          if (!await call('houseStash', { uid: stack.uid, qty: amount })) return;
          missing -= amount;
        }
      }
    } finally { setFetching(false); }
  }
  const need = Math.floor(50 * Math.pow(pr.lvl, 1.6));
  return <Win title="Berufe & Herstellung" icon="🔨" onClose={() => set({ panel: null, stationProf: null })} w={860}>
    <div className="tabs">{PROFS.map(p => <button key={p.id} className={`tab${prof === p.id ? ' on' : ''}`} style={{ borderColor: prof === p.id ? p.color : undefined }} onClick={() => setProf(p.id)}>{p.name} <span className="pill">{c.prof[p.id]?.lvl || 1}</span></button>)}</div>
    <div className="card row"><div className="grow"><b style={{ color: pd.color }}>{pd.name}</b> <span className="dim sm">{pd.desc}</span><Bar v={pr.exp} max={need} color={pd.color} h={10} label={`Lv ${pr.lvl} · ${pr.exp}/${need}`} /></div><div className="xs dim" style={{ maxWidth: 190 }}>{pr.lvl >= 100 ? 'Großmeister: −40 % Zeit, +Ertrag' : pr.lvl >= 50 ? 'Meister: −20 % Zeit, Doppelertrag-Chance' : 'Meisterschaft ab Lv 50 / 100'}</div></div>
    {pd.kind === 'gather' ? <div className="card sm" style={{ marginTop: 8 }}>Sammelberuf: Klicke in der Welt auf Erzadern, Kräuter oder Bäume. Benötigt Werkzeug ({pd.tool === 'pickaxe' ? 'Spitzhacke' : pd.tool === 'sickle' ? 'Sichel' : 'Axt'}) der passenden Stufe und Berufslevel (Stufe×10). Werkzeug stellt der Schmied her. Verfügbar: Stadtpark (Stufe 0), Glimmerwald, Eisenzahn …</div> : <>
      <div className="row wrap" style={{ margin: '8px 0' }}><input type="text" placeholder="Suchen…" value={q} onChange={e => setQ(e.target.value)} style={{ maxWidth: 160 }} /><label className="xs"><input type="checkbox" checked={learnedOnly} onChange={event => setLearnedOnly(event.target.checked)} /> Erlernte Rezepte</label><select value={tier} onChange={e => setTier(+e.target.value)} style={{ maxWidth: 130 }}><option value={-1}>Alle Stufen</option>{[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(t => <option key={t} value={t}>Stufe {t}</option>)}</select><span className="grow" /><span className="xs">Menge</span>{[1, 5, 10].map(n => <button key={n} className={`btn sm${qty === n ? ' on' : ''}`} onClick={() => setQty(n)}>{n}</button>)}<span className={canHere(prof) ? 'ok xs' : 'err xs'}>{canHere(prof) ? '✔ Werkstatt vorhanden' : '✖ Werkstatt fehlt (Kessel / Haus-Werkbank)'}</span></div>
      <div className="col scroll" style={{ maxHeight: 250 }}>{recipes.map(r => { const o = ITEMS[r.out.id]; const lock = pr.lvl < r.lvl; const miss = r.in.some(i => have(i.id) < i.n * qty); return <div key={r.id} className="card row" style={{ opacity: lock ? .5 : 1, padding: 6 }}><div className="slot" style={{ width: 44, height: 44 }}><Icon shape={o.icon.shape} color={o.icon.color} size={38} /></div><div className="grow"><b>{r.name}</b>{r.out.n > 1 ? ` ×${r.out.n}` : ''} <span className="pill">Lv {r.lvl}</span><div className="xs">{r.in.map(i => <span key={i.id} className={have(i.id) >= i.n * qty ? 'ok' : 'err'} style={{ marginRight: 8 }}>{ITEMS[i.id].name} {have(i.id)}/{i.n * qty}</span>)}</div><div className="xs dim">{r.sec * qty}s · +{r.exp * qty} EXP</div></div>{miss && !lock && canHere(prof) && r.in.every(i => have(i.id) + stash.filter(it => it.id === i.id).reduce((sum, it) => sum + it.qty, 0) >= i.n * qty) &&
        <button className="btn sm" disabled={fetching} onClick={() => void fetchMaterials(r)}>Material aus Truhe holen</button>}
        <button className="btn sm pri" disabled={lock || miss || !canHere(prof)} onClick={async () => { const x = await call('craft', { recipe: r.id, qty }); if (x) audio.sfx('craft'); }}>Herstellen</button></div>; })}</div><CraftExtras prof={prof} can={canHere(prof)} /></>}
    <div className="hr" /><div className="row"><b className="grow">Produktionswarteschlange ({c.craftJobs.length}/5) – läuft auch offline</b><button className="btn sm pri" disabled={!c.craftJobs.some(j => j.end <= now)} onClick={async () => { const r = await call('craftClaim'); if (r) audio.sfx('loot'); }}>Fertiges abholen</button></div>
    {c.craftJobs.map(j => { const r = RECIPES[j.recipe]; const left = j.end - now; return <div key={j.id} className="row card" style={{ padding: 5 }}><span className="grow">{r.name} ×{j.qty}</span>{left > 0 ? <><span className="dim">{fmtT(left)}</span><button className="btn sm dng" onClick={() => call('craftCancel', { id: j.id })}>✕</button></> : <span className="ok">✔ fertig</span>}</div>; })}</Win>;
}
const petIcon = (p: PetInst) => <img src={petIconUrl(SPECIES[p.species].art, SPECIES[p.species].color, 56)} width={46} height={46} style={{ borderRadius: 8, border: `2px solid ${RARITY_COLORS[p.rar]}`, background: '#0b1126' }} />;
export function PetsPanel() {
  const c = useS(s => s.char)!; useTick(1000); const [sel, setSel] = useState(c.activePet || c.pets[0]?.uid || ''); const [mate, setMate] = useState(''); const p = c.pets.find(x => x.uid === sel); const now = Date.now(); const sp = p ? SPECIES[p.species] : null;
  const eggs = c.inventory.filter(i => ITEMS[i.id].use?.hatch); const food = c.inventory.filter(i => ITEMS[i.id].use?.petFood);
  return <Win title="Pets" icon="🐾" onClose={() => set({ panel: null })} w={760}><div className="row wrap" style={{ alignItems: 'flex-start' }}>
    <div className="col" style={{ width: 'min(260px,100%)' }}><div className="grid scroll" style={{ gridTemplateColumns: 'repeat(4,58px)', maxHeight: 220 }}>{c.pets.map(x => <div key={x.uid} className={`slot${sel === x.uid ? ' sel' : ''}`} onClick={() => setSel(x.uid)} style={{ borderColor: RARITY_COLORS[x.rar] }}>{x.hatchAt ? <span>🥚</span> : petIcon(x)}{c.activePet === x.uid && <span className="q ok">★</span>}</div>)}</div>
      {eggs.length > 0 && <><div className="dim sm">Eier im Inventar:</div><div className="row wrap">{eggs.map(e => <ItemSlot key={e.uid} it={e} onClick={() => call('petHatch', { uid: e.uid })} />)}</div></>}{!c.pets.length && <div className="dim sm">Noch keine Pets. Eier droppen von Monstern (besonders Elite/Bosse), gibt es bei Petra im Marktviertel oder entstehen durch Zucht.</div>}</div>
    {p && sp && <div className="col grow card" style={{ minWidth: 250 }}><div className="row">{petIcon(p)}<div className="grow"><b>{p.name}</b>{p.trait && PET_TRAITS[p.trait] ? <span className="pill" title={PET_TRAITS[p.trait].desc}> {PET_TRAITS[p.trait].name}</span> : null}{p.stage >= 1 && PET_ABILITY[sp.role] ? <div className="xs ok">Fähigkeit: {PET_ABILITY[sp.role].name} – {PET_ABILITY[sp.role].desc}</div> : <div className="xs dim">Fähigkeit ab Entwicklungsstufe 1</div>} <span className="pill" style={{ color: RARITY_COLORS[p.rar] }}>{['Normal', 'Ungewöhnlich', 'Selten', 'Episch', 'Legendär'][p.rar]}</span><div className="xs dim">{sp.name} · Stufe {p.stage + 1} · Gen. {p.gen} · Rolle: {({ attack: 'Angriff', heal: 'Heilung', tank: 'Tank', buff: 'Buff', loot: 'Beute', finder: 'Ressourcenfinder' })[sp.role]}</div></div></div>
      {p.hatchAt ? <div className="col"><div>🥚 Schlüpft in {fmtT(p.hatchAt - now)}</div><button className="btn pri sm" disabled={p.hatchAt > now} onClick={() => call('petClaim', { uid: p.uid })}>Schlüpfen lassen</button></div> : <>
        <Bar v={p.exp} max={petExp(p.level)} color="#c46cff" h={12} label={`Level ${p.level} · ${p.exp}/${petExp(p.level)}`} /><Bar v={p.energy} max={100} color="#ffd34d" h={10} label={`Energie ${Math.round(p.energy)}`} /><div className="xs">Angriff {p.stats.atk} · Leben {p.stats.hp} · Tempo {p.stats.spd}</div>
        {p.trainStart ? <div className="row"><span>🏋 Training · {trainingReward(p.trainStart, now, p.level, RARITY_MULT[p.rar], BAL.offlineCap)} EXP abholbar · bis {BAL.offlineCap / 3600000} Stunden</span><button className="btn sm pri" onClick={() => call('petClaim', { uid: p.uid })}>Abholen</button></div> : <div className="row wrap"><button className={`btn sm${c.activePet === p.uid ? ' on' : ''}`} onClick={() => call('petActive', { uid: c.activePet === p.uid ? null : p.uid })}>{c.activePet === p.uid ? 'Aktiv ✔' : 'Als Begleiter'}</button><button className="btn sm" onClick={() => call('petTrain', { uid: p.uid, on: true })}>Offline-Training</button>{(['atk', 'hp', 'spd'] as const).map(fk => <button key={fk} className="btn sm" title="Fokus: dauerhafte Wertsteigerung (max. 40 Punkte)" onClick={() => call('petTrain', { uid: p.uid, on: true, focus: fk })}>Fokus {fk === 'atk' ? 'Angriff' : fk === 'hp' ? 'Leben' : 'Tempo'}</button>)}
          <button className="btn sm" disabled={p.stage >= 2 || p.level < EVO_LEVELS[p.stage + 1]} onClick={() => call('petEvolve', { uid: p.uid })}>Entwickeln{p.stage < 2 ? ` (Lv ${EVO_LEVELS[p.stage + 1]}, ${5000 * (p.stage + 1) ** 2}g)` : ''}</button><button className="btn sm" onClick={() => { const n = prompt('Neuer Name', p.name); if (n) call('petRename', { uid: p.uid, name: n }); }}>Umbenennen</button><button className="btn sm dng" onClick={() => confirm('Pet freilassen?') && call('petRelease', { uid: p.uid })}>Freilassen</button></div>}
        {!p.trainStart && food.length > 0 && <div className="row wrap"><span className="xs dim">Futter:</span>{food.map(f => <ItemSlot key={f.uid} it={f} size={42} onClick={() => call('useItem', { uid: f.uid, pet: p.uid })} />)}</div>}
        <div className="hr" /><b className="sm">Zucht (2000 Gold, Beim Züchter oder zu Hause)</b><div className="row"><select value={mate} onChange={e => setMate(e.target.value)}><option value="">Partner wählen…</option>{c.pets.filter(x => x.uid !== p.uid && !x.hatchAt && !x.trainStart && x.level >= 10 && x.energy >= 100).map(x => <option key={x.uid} value={x.uid}>{x.name} Lv{x.level}</option>)}</select><button className="btn sm pri" disabled={!c.pets.some(x => x.uid === mate && x.uid !== p.uid && x.energy >= 100 && !x.trainStart && !x.hatchAt && x.level >= 10) || !!p.trainStart || p.level < 10 || p.energy < 100 || c.gold < 2000 || c.pets.length >= 30} onClick={() => call('petBreed', { a: p.uid, b: mate })}>Züchten</button></div><div className="xs dim">Beide Eltern brauchen Level 10 und volle Energie. Die Brut dauert 20 Minuten. Das Ei erbt Seltenheit und Werte. Futter, ein Tierbett oder Offline-Ruhe füllen die Energie wieder auf.</div></>}</div>}</div></Win>;
}
export function HousesList() {
  const h = useS(s => s.houses); const c = useS(s => s.char)!; const loc = useS(s => s.loc); const mine = h?.list?.find((x: any) => x.id === c.houseId);
  if (!h) return <Win title="Häuser" icon="🏠" onClose={() => set({ panel: null })}><div className="dim">Lade…</div></Win>;
  const cap: number = h.capacity; const slots = Array.from({ length: cap }, (_, i) => h.list.find((x: any) => x.slot === i + 1) || null);
  return <Win title={h.kind === 'guild' ? 'Gildenhäuser' : 'Wohnviertel – Häuser'} icon="🏠" onClose={() => set({ panel: null })} w={720}><div className="row wrap"><span className="dim sm grow">Eine gemeinsame Welt: jede Parzelle gehört genau einem Spieler. Das Angebot wächst automatisch mit der Spielerzahl ({h.list.length}/{cap} belegt).</span>{h.kind === 'player' && !c.houseId && <button className="btn pri sm" onClick={async () => { const r = await call('houseBuy'); if (r) act('houseList'); }}>Haus kaufen ({BAL.houseCost}g)</button>}{h.kind === 'guild' && <button className="btn pri sm" onClick={async () => { const r = await call('guildHouseBuy'); if (r) act('houseList'); }}>Gildenhaus (20000g Gildenkasse)</button>}{mine && <button className="btn sm pri" onClick={() => call('houseEnter', { id: mine.id })}>Mein Haus betreten</button>}</div>
    {h.kind === 'player' && !c.houseId && !c.questsDone.includes('q_home') && <div className="card sm" style={{ marginTop: 6 }}>Hinweis: Schließe zuerst die Quest „Ein Dach über dem Kopf“ bei Maklerin Greta ab.</div>}
    <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,96px)', marginTop: 8 }}>{slots.map((x: any, i: number) => <div key={i} className="card c xs" style={{ padding: 5, borderColor: x?.id === c.houseId ? 'var(--gold)' : undefined, cursor: x ? 'pointer' : 'default', opacity: x ? 1 : .55 }} onClick={() => x && (x.open ? call('houseEnter', { id: x.id }) : x.rent ? call('houseRentTake', { id: x.id }) : toast('Kein Zutritt (privat)', 'err'))}><div style={{ fontSize: 22 }}>{x ? '🏠' : '🟩'}</div><b>Nr. {i + 1}</b><div className="dim">{x ? x.owner : 'frei'}</div>{x && <div>{x.open ? '🔓' : x.rent ? `Miete ${x.rent}g` : '🔒'}</div>}</div>)}</div></Win>;
}
export function HousePanel() {
  const h = useS(s => s.house)!; const vis = useS(s => s.visitors); const c = useS(s => s.char)!; const ref = useRef<HTMLCanvasElement>(null); const [sel, setSel] = useState(''); const [place, setPlace] = useState(''); const [rot, setRot] = useState(0); const floor = h.floor ?? 0; const [tab, setTab] = useState('fun'); const st = ROOM_STYLES.find(s => s.id === h.style)!;
  const rooms = h.kind === 'guild' ? guildRoomsOnFloor(h.headquarters ?? 0, floor) : [];
  const controls = [
    ...(floor > 0 ? [{ id: 'down', name: 'Treppe ab' }] : []),
    ...(floor + 1 < h.floors ? [{ id: 'up', name: 'Treppe auf' }] : []),
    ...rooms.map(room => ({ id: room.service, name: room.label })),
  ];
  const wallAction = (id: string) => {
    if (id === 'up' || id === 'down') {
      setPlace(''); setSel(''); visitorCell.current = undefined;
      void call('houseStairs', { floor: floor + (id === 'up' ? 1 : -1) });
    } else if (id === 'bank') set({ selected: { guildTab: 'bank' }, panel: 'guild' });
    else if (id === 'craft') set({ stationProf: rooms.find(room => room.service === id)!.profs[0], panel: 'craft' });
  };
  const furnItems = c.inventory.filter(i => FURN[i.id]); const visitorCell = useRef<{ x: number; y: number }>(); const mouse = useRef<{ x: number; y: number } | null>(null); const sref = useRef({ h, sel, place, rot, floor, vis, controls }); sref.current = { h, sel, place, rot, floor, vis, controls };
  useEffect(() => { const cv = ref.current!, ctx = cv.getContext('2d')!; let raf = 0; const loop = (t: number) => { raf = requestAnimationFrame(loop); const d = Math.min(2, devicePixelRatio || 1); cv.width = cv.clientWidth * d; cv.height = cv.clientHeight * d; ctx.setTransform(d, 0, 0, d, 0, 0); const w = cv.clientWidth, hh = cv.clientHeight; const S = sref.current; const st = ROOM_STYLES.find(s => s.id === S.h.style)!; try { drawRoom(ctx, w, hh, st.wall, st.floor, t, S.h.cols, S.h.rows); const g = roomGrid(w, hh, S.h.cols, S.h.rows); (S.h.furniture as any[]).filter(f => f.floor === S.floor).sort((a, b) => a.y - b.y).forEach(f => { const fd = FURN[f.furn]; const [fw, fh] = f.rot % 2 ? [fd.h, fd.w] : [fd.w, fd.h]; drawFurniture(ctx, fd.shape, g.ox + f.x * g.cw, g.oy + f.y * g.ch, fw * g.cw, fh * g.ch, fd.color, f.rot, t); if (f.id === S.sel) { ctx.strokeStyle = '#35e0ff'; ctx.lineWidth = 2; ctx.strokeRect(g.ox + f.x * g.cw, g.oy + f.y * g.ch, fw * g.cw, fh * g.ch); } });
        if (S.place && mouse.current) { const fd = FURN[S.place]; const [fw, fh] = S.rot % 2 ? [fd.h, fd.w] : [fd.w, fd.h]; const gx = Math.floor((mouse.current.x - g.ox) / g.cw), gy = Math.floor((mouse.current.y - g.oy) / g.ch); ctx.globalAlpha = .6; drawFurniture(ctx, fd.shape, g.ox + gx * g.cw, g.oy + gy * g.ch, fw * g.cw, fh * g.ch, fd.color, S.rot, t); ctx.globalAlpha = 1; }
        for (const box of roomWallControls(w, g, S.controls.map(control => control.id))) {
          drawRoomControl(ctx, box, S.controls.find(control => control.id === box.id)!.name);
        }
        S.vis.filter((v: any) => (v.floor ?? 0) === S.floor).forEach((v: any, i: number) => drawCharacter(ctx, g.ox + (v.id === view.me && visitorCell.current ? visitorCell.current.x + .5 : 2 + i * 2) * g.cw, g.oy + (v.id === view.me && visitorCell.current ? visitorCell.current.y + .8 : g.rows - .4) * g.ch, Math.max(.7, w / 900), { cls: v.cls, look: v.look, eq: {} as any, facing: 1, t, moving: false, attack: 0 })); } catch { /* */ } }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, []);
  const cell = (e: React.PointerEvent) => { const cv = ref.current!, r = cv.getBoundingClientRect(); const g = roomGrid(r.width, r.height, h.cols, h.rows); const px = e.clientX - r.left, py = e.clientY - r.top; return { px, py, gx: Math.floor((px - g.ox) / g.cw), gy: Math.floor((py - g.oy) / g.ch), g }; };
  const click = async (e: React.PointerEvent) => { const { px, py, gx, gy, g } = cell(e);
    const wall = roomWallControls(ref.current!.clientWidth, g, controls.map(control => control.id))
      .find(box => px >= box.x && px <= box.x + box.w && py >= box.y && py <= box.y + box.h);
    if (wall) return wallAction(wall.id);
    if (gx < 0 || gy < 0 || gx >= g.cols || gy >= g.rows) return; if (!place && !sel) visitorCell.current = { x: gx, y: gy }; const hit = (h.furniture as any[]).filter(f => f.floor === floor).find(f => { const fd = FURN[f.furn]; const [fw, fh] = f.rot % 2 ? [fd.h, fd.w] : [fd.w, fd.h]; return gx >= f.x && gx < f.x + fw && gy >= f.y && gy < f.y + fh; });
    if (!h.edit || tab !== 'furn') {
      if (!hit) return;
      const prof = BENCH_PROFS[hit.furn]?.[0];
      if (prof) set({ panel: 'craft', stationProf: prof });
      else if (FURN[hit.furn].kind === 'chest' && h.edit) setTab('store');
      else if (FURN[hit.furn].kind === 'garden' && h.edit) await call('houseGarden');
      else if (FURN[hit.furn].kind === 'petbed') set({ panel: 'pets' });
      else if (FURN[hit.furn].kind === 'bed') await call('houseRest');
      return;
    }
    if (place) { const it = furnItems.find(i => i.id === place); if (!it) return setPlace(''); const r = await call('housePlace', { uid: it.uid, x: gx, y: gy, rot, floor }); if (r) audio.sfx('equip'); if (!r || !furnItems.some(i => i.id === place && i.qty > 1)) setPlace(''); }
    else if (sel && !hit) { const f = (h.furniture as any[]).find(x => x.id === sel); if (f) { const r = await call('houseMove', { id: sel, x: gx, y: gy, rot: f.rot }); if (r) setSel(''); } } else setSel(hit?.id === sel ? '' : hit?.id || ''); };
  return <div className="app house-interior"><canvas ref={ref} className="house-canvas" style={{ touchAction: 'none' }} onPointerUp={click} onPointerMove={e => { const { px, py } = cell(e); mouse.current = { x: px, y: py }; }} />
    <div className="hud"><div className="card col house-controls">
      <div className="row"><b className="grow">{h.propertyId ? 'Immobilie' : (h.kind === 'guild' ? 'Gildenhaus' : 'Haus') + ' Nr. ' + h.slot} · {h.owner}</b><button className="btn sm dng" onClick={() => call('houseLeave').then(() => set({ house: null }))}>Verlassen</button></div>
      {h.kind === 'guild' && <div className="row wrap">
        <span className="pill">Hauptquartier · Stufe {h.headquarters ?? 0}</span>
        {h.edit && <button className="btn sm" onClick={() => call('guildHq')}>Hauptquartier ausbauen</button>}
      </div>}
      <div className="xs dim">Besucher: {vis.map((v: any) => v.name).join(', ')}</div>
      {controls.length > 0 && <div className="row wrap"><span>Etage {floor + 1}/{h.floors}</span>{controls.map(control => <button key={control.id} className="btn sm" onClick={() => wallAction(control.id)}>{control.name}</button>)}</div>}
      {h.edit ? <><Tabs tabs={[['furn', 'Möbel'], ['room', 'Raum'], ['store', 'Lager'], ['fun', 'Aktionen']]} v={tab} set={value => { setTab(value); setSel(''); setPlace(''); }} />
        {tab === 'furn' && <><div className="xs dim">Möbel wählen → ins Raster tippen. Platziertes antippen zum Verschieben/Drehen/Entfernen. Möbel stellst du beim Bauwesen her oder kaufst sie.</div><div className="grid">{furnItems.map(i => <ItemSlot key={i.uid} it={i} sel={place === i.id} onClick={() => { setPlace(place === i.id ? '' : i.id); setSel(''); }} />)}</div>{!furnItems.length && <div className="dim sm">Keine Möbel im Inventar.</div>}
          <div className="row wrap"><button className="btn sm" onClick={() => setRot((rot + 1) & 3)}>⟳ Drehen ({rot * 90}°)</button>{sel && <><button className="btn sm" onClick={async () => { const f = (h.furniture as any[]).find(x => x.id === sel); if (f) await call('houseMove', { id: sel, x: f.x, y: f.y, rot: (f.rot + 1) & 3 }); }}>⟳ Gewähltes drehen</button><button className="btn sm dng" onClick={async () => { await call('houseRemove', { id: sel }); setSel(''); }}>Einpacken</button></>}</div></>}
        {tab === 'room' && <><div className="dim xs">Raumstil · {h.cols} × {h.rows} Felder</div>
          {h.kind === 'player' && !h.rentalInterior && <button className="btn sm" disabled={h.additions >= 3} onClick={() => call('houseExpand')}>Raum erweitern ({BAL.floorCost * ((h.additions ?? 0) + 1)} Gold) · {h.additions ?? 0}/3</button>}<div className="row wrap">{ROOM_STYLES.map(s => <button key={s.id} className={`btn sm${h.style === s.id ? ' on' : ''}`} onClick={() => call('houseStyle', { style: s.id })}>{s.name}{s.price ? ` (${s.price}g)` : ''}</button>)}</div>{h.kind === 'player' && <button className="btn sm" disabled={h.floors >= 3} onClick={() => call('houseFloor')}>Etage anbauen ({BAL.floorCost * h.floors}g) – {h.floors}/3</button>}
          {h.kind === 'player' && !h.rentalInterior && <><div className="dim xs">Besuchsrechte</div><div className="row">{[['all', 'Alle'], ['friends', 'Freunde'], ['private', 'Privat']].map(([k, l]) => <button key={k} className={`btn sm${h.visit === k ? ' on' : ''}`} onClick={() => call('houseVisit', { mode: k })}>{l}</button>)}</div>{!h.propertyId && <button className="btn sm" onClick={() => { const p = prompt('Mietpreis pro 24 h (0 = nicht vermieten)', String(h.rent?.price || 0)); if (p !== null) call('houseRent', { price: +p }); }}>Vermieten{h.rent ? ` (${h.rent.price}g)` : ''}</button>}</>}</>}
        {tab === 'store' && <><div className="dim xs">Truhen-Lager (benötigt Lagertruhe)</div><div className="grid scroll" style={{ maxHeight: 120 }}>{(h.stash || []).map((i: any) => <ItemSlot key={i.uid} it={i} onClick={() => call('houseStash', { uid: i.uid, qty: i.qty })} />)}</div><div className="dim xs">Inventar → Truhe</div><div className="grid scroll" style={{ maxHeight: 120 }}>{c.inventory.map(i => <ItemSlot key={i.uid} it={i} onClick={() => call('houseStash', { put: true, uid: i.uid, qty: i.qty })} />)}</div></>}
        {tab === 'fun' && <div className="col"><button className="btn sm" onClick={() => call('houseRest')}>🛏 Ausruhen (Leben/Ressource/Pet-Energie) · Wohnkomfort {comfortOf(h.furniture)}</button><button className="btn sm" onClick={() => call('houseGarden')}>🌱 Garten: {h.garden ? (Date.now() - h.garden.plantedAt > 6e5 ? 'Ernten' : 'wächst…') : 'Pflanzen'}</button><button className="btn sm" onClick={() => set({ panel: 'craft' })}>🔨 Werkbank-Herstellung</button><div className="xs dim">Werkbank (Schmieden/Technik/Schneidern/Bauen), Alchemietisch (Alchemie/Kochen/Zucht): −20 % Zeit. Tierbett: Pet-Energie.</div></div>}</> : <div className="dim sm">Du bist Besucher. Einrichtung ist sichtbar und persistent.</div>}
    </div></div></div>;
}
void FURNITURE; void drawPet; void Icon; void fmt; void profNeed;
