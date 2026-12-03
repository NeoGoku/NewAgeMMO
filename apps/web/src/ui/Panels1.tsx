import { masteryUnlocked, factionRank, FACTION_RANKS } from '@nam/game-data';
import React, { useState, useMemo } from 'react';
import { setBonusOf, skillRankMods, skillUpgradeCost, SKILL_RANK_MAX, ATTRS, ATTR_NAMES, SLOTS, SLOT_NAMES, RARITY_COLORS, RARITY_MULT, derive, gearOf, CLASS_BASE, bonusPointCost, BAL, type Slot, type ItemInst, type Attrs } from '@nam/shared';
import { PATH_TALENTS, SPECIALIZATIONS, ITEMS, SKILLS, CLASSES, LOCS, NPCS, MOBS, QUESTS, FACTIONS, ELEMENT_COLOR } from '@nam/game-data';
import { state, set, useS, toast } from '../store'; import { act, call, view } from '../game'; import { audio } from '../audio'; import { drawCharacter, drawBackground } from '../render';
import { Win, ItemSlot, Icon, Bar, Tabs, skillIcon, fmt, ItemTip } from './kit'; import { goalText } from './Game'; import { Forge } from './Forge';
import { geoDo } from '../geo/bus';
import { questCategory, type QuestPinRole } from '../geo/quest-map';
export function Inventory() {
  const c = useS(s => s.char)!; const [sel, setSel] = useState<string>(''); const [f, setF] = useState('all'); const [q, setQ] = useState(''); const [multi, setMulti] = useState<string[] | null>(null); const it = c.inventory.find(i => i.uid === sel); const d = it ? ITEMS[it.id] : null; const eq = d?.slot ? c.equipment[d.slot] : null;
  const ql = q.trim().toLowerCase();
  const list = c.inventory.filter(i => (f === 'all' || (f === 'gear' ? ['weapon', 'armor', 'accessory', 'mount'].includes(ITEMS[i.id].type) : f === 'use' ? ITEMS[i.id].type === 'consumable' : f === 'gem' ? i.id.startsWith('gem_') : f === 'rare' ? i.rar >= 2 && ['weapon', 'armor', 'accessory'].includes(ITEMS[i.id].type) : ['material', 'misc', 'tool', 'egg', 'furniture'].includes(ITEMS[i.id].type))) && (!ql || ITEMS[i.id].name.toLowerCase().includes(ql)));
  const cmp = (a: ItemInst | null | undefined, k: 'atk' | 'def' | 'mdef' | 'hp') => a ? Math.round((ITEMS[a.id][k] || 0) * RARITY_MULT[a.rar]) : 0;
  const mockEq = Object.fromEntries(Object.entries(c.equipment).map(([k, v]) => [k, v!.id]));
  return <Win title={`Inventar (${c.inventory.length}/${BAL.invSize})`} icon="🎒" onClose={() => set({ panel: null })} w={820}>
    <div className="row wrap" style={{ alignItems: 'flex-start' }}>
      <div className="col" style={{ width: 'min(250px,100%)' }}><div className="card c" style={{ position: 'relative', height: 150 }}><MiniChar /></div>
        <div className="grid" style={{ gridTemplateColumns: 'repeat(3,58px)', justifyContent: 'center' }}>{SLOTS.map(s => <div key={s} className="c xs dim"><ItemSlot it={c.equipment[s]} onClick={() => c.equipment[s] && act('unequip', { slot: s })} />{SLOT_NAMES[s]}</div>)}</div>
        <div className="row"><span className="gold">🪙 {c.gold.toLocaleString('de')}</span><span className="grow" /><button className="btn sm" onClick={() => act('sortInv')}>Sortieren</button></div></div>
      <div className="col grow" style={{ minWidth: 240 }}><Tabs tabs={[['all', 'Alle'], ['gear', 'Ausrüstung'], ['rare', 'Selten+'], ['gem', 'Edelsteine'], ['use', 'Verbrauch'], ['mat', 'Material']]} v={f} set={setF} />
        <div className="row"><input type="text" className="grow" placeholder="Suchen …" value={q} onChange={e => setQ(e.target.value)} />{multi ? <><button className="btn sm dng" disabled={!multi.length} onClick={async () => { await call('dismantle', { uids: multi }); setMulti(null); }}>Zerlegen ({multi.length})</button><button className="btn sm" onClick={() => setMulti(null)}>Abbrechen</button></> : <button className="btn sm" onClick={() => setMulti([])}>Zerlegen …</button>}</div>
        <div className="grid scroll" style={{ maxHeight: 250 }}>{list.map(i => <ItemSlot key={i.uid} it={i} sel={multi ? multi.includes(i.uid) : i.uid === sel} onClick={() => multi ? (['weapon', 'armor', 'accessory'].includes(ITEMS[i.id].type) && !i.lock && setMulti(multi.includes(i.uid) ? multi.filter(x => x !== i.uid) : [...multi, i.uid])) : setSel(i.uid)} />)}</div>
        {it && d && <div className="card col"><ItemTip it={it} />{d.slot && <div className="xs">{(['atk', 'def', 'mdef', 'hp'] as const).filter(k => d[k] || eq && ITEMS[eq.id][k]).map(k => { const df = cmp(it, k) - cmp(eq, k); return <span key={k} style={{ marginRight: 8 }} className={df > 0 ? 'ok' : df < 0 ? 'err' : 'dim'}>{k.toUpperCase()} {df > 0 ? '+' : ''}{df}</span>; })}</div>}
          {eq && <details className="card"><summary className="xs">Aktuell getragen vergleichen</summary><ItemTip it={eq} /></details>}<Forge it={it} onDone={() => setSel('')} />
          <div className="row wrap">{(d.slot || d.use) && <button className="btn sm pri" onClick={() => { act(d.slot ? 'equip' : 'useItem', { uid: it.uid }); audio.sfx(d.slot ? 'equip' : 'click'); if (d.slot || it.qty <= 1) setSel(''); }}>{d.slot ? 'Ausrüsten' : d.use?.hatch ? 'Ausbrüten' : 'Benutzen'}</button>}
            <button className="btn sm" onClick={() => { act('stashPut', { uid: it.uid, qty: it.qty }); setSel(''); }}>Ins Lager</button><button className="btn sm dng" onClick={() => { if (confirm(`${d.name} zerstören?`)) { act('destroy', { uid: it.uid, qty: it.qty }); setSel(''); } }}>Zerstören</button></div></div>}
        {c.stash.length > 0 && <details><summary className="dim">Persönliches Lager ({c.stash.length}/{BAL.stashSize})</summary><div className="grid scroll" style={{ maxHeight: 130, marginTop: 6 }}>{c.stash.map(i => <ItemSlot key={i.uid} it={i} onClick={() => act('stashTake', { uid: i.uid, qty: i.qty })} />)}</div></details>}
      </div></div></Win>;
}
function MiniChar() { const c = state.char!; const ref = React.useRef<HTMLCanvasElement>(null); React.useEffect(() => { const cv = ref.current!, ctx = cv.getContext('2d')!; let raf = 0; const loop = (t: number) => { cv.width = cv.clientWidth * 2; cv.height = cv.clientHeight * 2; ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.clearRect(0, 0, cv.clientWidth, cv.clientHeight); const cc = state.char!; try { drawCharacter(ctx, cv.clientWidth / 2, cv.clientHeight - 10, 1.4, { cls: cc.cls, look: cc.look, eq: Object.fromEntries(Object.entries(cc.equipment).map(([k, v]) => [k, v!.id])) as any, facing: 1, t, moving: false, attack: 0 }); } catch { /* */ } raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }, []); void c; return <canvas ref={ref} style={{ width: '100%', height: '100%' }} />; }
function SkillRank({ id, lvl }: { id: string; lvl: number }) {
  const c = useS(s => s.char)!; const rank = c.skillRank?.[id] ?? 1; const k = skillRankMods(rank); const cost = skillUpgradeCost(rank, lvl); const max = rank >= SKILL_RANK_MAX;
  return <div className="xs row" onClick={e => e.stopPropagation()}><span className="pill">Rang {rank}/{SKILL_RANK_MAX}</span><span className="dim">Stärke ×{k.pow.toFixed(2)} · Abkling. ×{k.cd.toFixed(2)}</span>
    {!max && <button className="btn sm" disabled={c.gold < cost.gold || c.trainExp < cost.train || c.level < cost.level} title={`Benötigt Level ${cost.level}`} onClick={() => act('skillUpgrade', { id })}>Aufwerten ({cost.gold} G, {cost.train} TP)</button>}</div>;
}
export const statsOf = (c: any) => { const mods: any = { atkPct: 0, defPct: 0, critAdd: 0, hpPct: 0, dodgeAdd: 0, speedPct: 0, lifesteal: 0, thorns: 0 }; { const sb = setBonusOf(c.equipment, (id: string) => ITEMS[id]); for (const k in sb.mods) mods[k] += (sb.mods as any)[k]; } for (const p of CLASSES[c.cls as keyof typeof CLASSES].passives) if (c.level >= p.lvl) for (const k in p.mods) mods[k] += (p.mods as any)[k]; const gear = gearOf(c.equipment, (id: string) => ITEMS[id]); for (const k in gear.mods) mods[k] = (mods[k] || 0) + (gear.mods as any)[k]; return derive(c.cls, c.level, c.attrs, gear, c.prestige, mods); };
export function Character() {
  const c = useS(s => s.char)!; const [tab, setTab] = useState('attr'); const [pick, setPick] = useState(''); const cd = CLASSES[c.cls]; const st = useMemo(() => statsOf(c), [c]); const cost = bonusPointCost(c.bonusPoints);
  const bonus = (a: string) => ({}) ; void bonus;
  return <Win title={`${c.name} – ${cd.name}`} icon="⚔" onClose={() => set({ panel: null })} w={760}><Tabs tabs={[['attr', 'Attribute'], ['skill', 'Fertigkeiten'], ['paths', 'Fertigkeitsbaum'], ['pass', 'Passive'], ['train', 'Training'], ...(c.cls === 'summoner' ? [['summ', 'Kreaturen']] as [string, string][] : []), ['rep', 'Ruf']]} v={tab} set={setTab} />
    {tab === 'attr' && <div className="row wrap" style={{ alignItems: 'flex-start' }}><div className="col grow" style={{ minWidth: 250 }}><div className="row"><b>Freie Punkte: <span className="gold">{c.statPoints}</span></b><span className="grow" /><span className="dim xs">+1 je Level</span></div>
      {ATTRS.map(a => <div key={a} className="row card" style={{ padding: 6 }}><span className="grow">{ATTR_NAMES[a]}</span><b>{c.attrs[a]}</b>{[1, 5].map(n => <button key={n} className="btn sm" disabled={c.statPoints < n} onClick={() => { act('stat', { attr: a, n }); audio.sfx('click'); }}>+{n}</button>)}</div>)}</div>
      <div className="card col" style={{ minWidth: 200, gap: 2 }}><b>Werte</b>{([['Leben', st.maxHp], ['Ressource (' + cd.resource + ')', st.maxRes], ['Angriff', Math.round(st.atk)], ['Zauberkraft', Math.round(st.matk)], ['Rüstung', Math.round(st.def)], ['Magieabwehr', Math.round(st.mdef)], ['Krit. Chance', st.crit.toFixed(1) + '%'], ['Krit. Schaden', Math.round(st.critDmg * 100) + '%'], ['Ausweichen', st.dodge.toFixed(1) + '%'], ['Blocken', st.block.toFixed(1) + '%'], ['Angriffstempo', (st.atkMs / 1000).toFixed(2) + 's'], ['Heilkraft', Math.round(st.healPow)]] as [string, any][]).map(([k, v]) => <div key={k} className="row sm"><span className="grow dim">{k}</span><b>{v}</b></div>)}{c.prestige > 0 && <div className="gold sm">Prestige {c.prestige}: +{c.prestige}% alle Werte</div>}</div></div>}
    {tab === 'skill' && <div className="col"><div className="dim sm">Skill antippen, dann einen der 6 Hotbar-Plätze wählen. Alle Skills wirken serverseitig.</div>
      <div className="row wrap">{c.hotbar.map((id, i) => <div key={i} className={`slot${pick ? ' sel' : ''}`} onClick={() => { if (pick) { act('hotbar', { slot: i, id: pick }); setPick(''); } else if (id) act('hotbar', { slot: i, id: null }); }}>{id ? skillIcon(id) : <span className="dim">{i + 1}</span>}</div>)}</div>
      <details className="card"><summary>Fertigkeitsvorlagen</summary><p className="dim sm">Speichere deine freigeschalteten Fertigkeiten in der aktuellen Reihenfolge. Zum Laden muss der passende Pfad aktiv sein.</p>
        {([0, 1, 2] as const).map(slot => <div className="row wrap" key={slot}>
          <b className="grow">Vorlage {slot + 1}</b>
          <button className="btn sm" onClick={() => act('skillPreset', { slot, action: 'save' })}>{c.skillPresets?.[slot] ? 'Überschreiben' : 'Speichern'}</button>
          <button className="btn sm" disabled={!c.skillPresets?.[slot]} onClick={() => act('skillPreset', { slot, action: 'load' })}>Laden</button>
        </div>)}
      </details>
      <div className="col scroll" style={{ maxHeight: 340 }}>{cd.skills.map(s => { const lock = !masteryUnlocked(s, c.questsDone) || c.level < s.lvl || (!!s.specialization && c.choices.specialization !== s.specialization); return <div key={s.id} className={`card row${pick === s.id ? ' sel' : ''}`} style={{ opacity: lock ? .5 : 1, cursor: lock ? 'default' : 'pointer', padding: 7 }} onClick={() => !lock && setPick(pick === s.id ? '' : s.id)}><div className="slot" style={{ borderColor: ELEMENT_COLOR[s.el] }}>{skillIcon(s.id)}</div><div className="grow"><b>{s.name}</b> <span className="pill">{!masteryUnlocked(s, c.questsDone) ? 'Meisterprüfung' : lock ? `Lv ${s.lvl}` : s.kind}</span><div className="dim xs">{s.desc}{s.mastery && ' · PvE'}</div><div className="xs">Kosten {s.cost} {cd.resource} · Abklingzeit {s.cd}s · Stärke ×{s.pow || '—'}</div>{!lock && <SkillRank id={s.id} lvl={s.lvl} />}</div></div>; })}</div></div>}
    {tab === 'paths' && <div className="col">
      <b>{cd.skills[0].name} → Spezialisierung</b>
      <p className="dim sm">Nach der ersten Fertigkeit deiner Klasse bleibt sechs Sekunden Zeit für eine verstärkte Folgefertigkeit. Wechsle den Pfad außerhalb einer Kampfszene.</p>
      <div className="row wrap">{Object.entries(SPECIALIZATIONS).map(([id, path]) => {
        const finish = cd.skills.find(s => s.specialization === id)!;
        const mastery = cd.skills.find(s => s.specialization === id && s.mastery);
        return <section className="card col grow" key={id}>
          <b>{path.name} · Stufe {path.level}</b>
          <span>{finish.name}</span>
          {mastery && <span className="xs dim">{mastery.name} · Meisterprüfung ab Stufe 80 · PvE</span>}
          <span className="dim sm">{id === 'assault' ? 'Schaden am gewählten Ziel' : finish.kind === 'heal' ? 'Heilt dich selbst' : 'Absorbiert erlittenen Schaden'}</span>
          <button className="btn sm" disabled={c.level < path.level || c.choices.specialization === id} onClick={() => act('specialize', { path: id })}>
            {c.choices.specialization === id ? 'Aktiv' : 'Pfad wählen'}
          </button>
          {c.choices.specialization === id && Object.entries(PATH_TALENTS).filter(([, talent]) => talent.path === id).map(([key, talent]) => <div className="col" key={key}>
            <strong>{talent.name} · Stufe {talent.level}</strong><span className="sm">{talent.desc}</span>
            <button className="btn sm" disabled={c.level < talent.level || !!c.choices.pathTalent} onClick={() => act('learnPathTalent', { id: key })}>{c.choices.pathTalent === key ? 'Talent aktiv' : 'Talent wählen'}</button>
          </div>)}
        </section>;
      })}</div>
      <p className="dim sm">Du kannst ein Talent deines Pfades wählen. Im PvP gelten Grundrang und Grundwirkung.</p>
      {c.choices.pathTalent && <button className="btn sm" onClick={() => act('resetPathTalent')}>Talent kostenlos zurücksetzen</button>}
    </div>}
    {tab === 'pass' && <div className="col">{(() => { const sb = setBonusOf(c.equipment, (id: string) => ITEMS[id]); return <div className="card xs"><b>Ausrüstungsset</b>: {sb.n} Teile der Stufe {sb.tier >= 0 ? sb.tier : '–'}{sb.lines.length ? sb.lines.map(l => <div key={l} className="ok">{l}</div>) : <div className="dim">Trage 3, 5 oder 7 Teile derselben Qualitätsstufe für Boni.</div>}</div>; })()}{cd.passives.map(p => <div key={p.name} className="card row" style={{ opacity: c.level >= p.lvl ? 1 : .45 }}><span className="pill">Lv {p.lvl}</span><b className="grow">{p.name}</b><span className="ok">{p.desc}</span></div>)}</div>}
    {tab === 'train' && <div className="col"><div className="card"><b>Trainings-EXP: <span className="gold">{fmt(c.trainExp)}</span></b><div className="dim sm">Berufe, Quests und Wissensbände liefern Trainings-EXP. Jeder Zusatzpunkt kostet exponentiell mehr (nächster: <b>{fmt(cost)}</b>). Unbegrenzt möglich.</div><div className="dim sm">Bisher gekaufte Zusatzpunkte: {c.bonusPoints}</div></div>
      <div className="grid" style={{ gridTemplateColumns: 'repeat(auto-fill,150px)' }}>{ATTRS.map(a => <button key={a} className="btn" disabled={c.trainExp < cost} onClick={() => { act('buyBonus', { attr: a }); audio.sfx('levelup'); }}>+1 {ATTR_NAMES[a]}</button>)}</div>
      <div className="card sm">⭐ Prestige: ab Level 100 füllt zusätzliche EXP die Prestige-Leiste ({fmt(c.pexp)} / {fmt(BAL.prestigeExp)}). Jeder Rang: +1 Punkt & +1 % alle Werte. Rang: <b>{c.prestige}</b></div></div>}
    {tab === 'summ' && <div className="col">{Object.entries(cd.summons || {}).map(([k, s]) => { const sk = cd.skills.find(x => x.summon === k)!; const act_ = view.snap?.me.sum?.find((x: any) => x.kind === k); return <div key={k} className="card row" style={{ opacity: c.level >= sk.lvl ? 1 : .45 }}><span style={{ width: 14, height: 40, borderRadius: 4, background: s.color }} /><div className="grow"><b>{s.name}</b><div className="dim xs">Freischaltung Lv {sk.lvl} · Skill „{sk.name}“ · Stärke ×{sk.pow}</div></div>{act_ ? <span className="ok">aktiv {Math.ceil(act_.left / 1000)}s</span> : <span className="dim">bereit</span>}</div>; })}<div className="dim sm">Beschworene Kreaturen kämpfen automatisch an deiner Seite und sind getrennt von Pets.</div></div>}
    {tab === 'rep' && <div className="col">{Object.entries(FACTIONS).map(([k, n]) => <div key={k} className="card row"><b className="grow">{n}</b><span className={(c.rep[k] || 0) >= 0 ? 'ok' : 'err'}>{c.rep[k] || 0} · {factionRank(c.rep[k] ?? 0)?.name ?? 'Misstrauen'}{FACTION_RANKS.find(rank => rank.rep > (c.rep[k] ?? 0)) && ` / ${FACTION_RANKS.find(rank => rank.rep > (c.rep[k] ?? 0))!.rep}`}</span></div>)}<div className="dim sm">Entscheidungen in Quests verändern dein Ansehen bei den Fraktionen.</div><div className="card sm">Ehre: <b>{c.honor}</b> · Arenapunkte: <b>{c.arenaPts}</b> · Titel: {c.titles.join(', ') || '—'}</div></div>}
  </Win>;
}
export function MapPanel() {
  const c = useS(s => s.char)!; const loc = useS(s => s.loc); const [sel, setSel] = useState(loc); const d = LOCS[sel]; const cur = LOCS[loc]; const direct = cur.links.find(l => l.to === sel); const known = c.discovered.includes(sel); const tele = Object.values(NPCS).some(n => n.loc === loc && ['vex', 'hafenmeister', 'rat_magier'].includes(n.id)) && d.tele !== undefined && known && sel !== loc;
  const edges: [string, string][] = []; for (const l of Object.values(LOCS)) for (const k of l.links) if (l.id < k.to) edges.push([l.id, k.to]);
  return <Win title="Weltkarte" icon="🗺" onClose={() => set({ panel: null })} w={780}><div className="mapwrap"><svg viewBox="0 0 100 100" preserveAspectRatio="none" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }}>{edges.map(([a, b]) => <line key={a + b} x1={LOCS[a].map[0]} y1={LOCS[a].map[1]} x2={LOCS[b].map[0]} y2={LOCS[b].map[1]} stroke={c.discovered.includes(a) && c.discovered.includes(b) ? '#7fb8ff88' : '#7fb8ff22'} strokeWidth=".4" strokeDasharray="1.2 1" vectorEffect="non-scaling-stroke" />)}</svg>
    {Object.values(LOCS).map(l => <div key={l.id} className={`mapnode ${l.kind}${l.id === loc ? ' cur' : ''}${c.discovered.includes(l.id) ? '' : ' unk'}`} style={{ left: `${l.map[0]}%`, top: `${l.map[1]}%`, outline: sel === l.id ? '2px solid var(--cy)' : undefined }} onClick={() => { audio.sfx('click'); setSel(l.id); }}>{c.discovered.includes(l.id) ? (l.kind === 'city' ? '🏙' : l.kind === 'boss' ? '☠' : l.kind === 'arena' ? '⚔' : l.kind === 'district' ? '🏘' : '🌲') : '?'}</div>)}</div>
    <div className="card col" style={{ marginTop: 8 }}><div className="row"><b className="grow">{known ? d.name : '???'}</b><span className="pill">Lv {d.lvl[0]}–{d.lvl[1]}</span>{d.pvp && <span className="pill err">PvP</span>}{d.safe && <span className="pill ok">Sicher</span>}</div>
      {known && <><div className="dim sm">{d.desc}</div><div className="xs">Gegner: {[...new Set(d.spawns.map(s => MOBS[s.mob].name))].join(', ') || '—'}</div><div className="xs">NPCs: {d.hotspots.filter(h => h.npc).map(h => NPCS[h.npc!].name).join(', ') || '—'}</div></>}
      <div className="row wrap">{sel === loc ? <span className="ok">📍 Du bist hier</span> : direct ? <button className="btn pri sm" onClick={async () => { const r = await call('travel', { to: sel }); if (r) set({ panel: null }); }}>Reisen ({direct.sec}s)</button> : null}{tele && <button className="btn sm" onClick={async () => { const r = await call('teleport', { to: sel }); if (r) set({ panel: null }); }}>Teleport ({d.tele} Gold)</button>}{!direct && !tele && sel !== loc && <span className="dim sm">Nur über Nachbarorte erreichbar{known ? ' (Teleporter-NPC in Städten)' : ''}.</span>}</div></div></Win>;
}
export function QuestPanel() {
  const c = useS(s => s.char)!;
  const inScene = useS(s => s.inScene);
  const [tab, setTab] = useState('act');
  const [selected, setSelected] = useState('');
  const active = Object.keys(c.quests).map(id => QUESTS[id]).filter(Boolean);
  const available = Object.values(QUESTS).filter(q => q.type !== 'hidden' && c.level >= q.lvl - 3 && !c.quests[q.id] &&
    !c.questsDone.includes(q.id) && (!q.prereq || c.questsDone.includes(q.prereq)));
  const list = tab === 'act' ? active : tab === 'av' ? available : c.questsDone.map(id => QUESTS[id]).filter(Boolean);
  const quest = list.find(q => q.id === selected);
  const progress = quest && c.quests[quest.id];
  const role: QuestPinRole = progress?.state === 'done' ? 'turnin' : progress ? 'objective' : 'giver';
  const showMap = (navigate: boolean) => {
    if (!quest) return;
    set({ tracked: quest.id, panel: null, navPanel: '' });
    geoDo('quest', { id: quest.id, role, navigate });
  };
  return <Win title="Quests" icon="📜" onClose={() => set({ panel: null })} w={700}>
    <Tabs tabs={[['act', `Aktiv (${active.length})`], ['av', `Verfügbar (${available.length})`], ['done', `Erledigt (${c.questsDone.length})`]]}
      v={tab} set={value => { setTab(value); setSelected(''); }} />
    {quest ? <div className="card col">
      <div className="row"><button className="btn sm" onClick={() => setSelected('')}>Zur Liste</button><h3 className="grow">{quest.name}</h3></div>
      <div>{questCategory[quest.type]} · Stufe {quest.lvl}{progress?.state === 'done' && ' · Abgabebereit'}</div>
      {(quest.desc || quest.offer) && <p>{quest.desc || quest.offer}</p>}
      {quest.goals.map((goal, i) => <div key={i} className="row sm">
        <span className="grow">{goal.label || goalText(goal)}</span>
        <b>{progress ? (progress.prog[i] ?? 0) + '/' + goal.n : goal.n}</b>
      </div>)}
      {quest.giver && NPCS[quest.giver] && <div className="dim sm">Questgeber · {NPCS[quest.giver].name}</div>}
      {NPCS[quest.turnin] && <div className="dim sm">Abgabe · {NPCS[quest.turnin].name}</div>}
      <div className="dim sm">Belohnung · {quest.scale ? 'skaliert mit Level' : `${quest.reward.exp || 0} EXP, ${quest.reward.gold || 0} Gold`}
        {quest.reward.items?.map(i => ', ' + (ITEMS[i.id]?.name ?? i.id)).join('')}
        {quest.reward.stat ? ', +' + quest.reward.stat + ' Attributpunkte' : ''}
        {quest.reward.train ? ', +' + quest.reward.train + ' Trainings-EXP' : ''}
      </div>
      <div className="row wrap">
        <button className="btn sm" disabled={inScene} onClick={() => showMap(false)}>Auf Karte anzeigen</button>
        {tab !== 'done' && <button className="btn sm pri" disabled={inScene} onClick={() => showMap(true)}>Navigieren</button>}
        {progress && quest.type !== 'main' && <button className="btn sm dng" onClick={() => call('questAbandon', { id: quest.id })}>Abbrechen</button>}
      </div>
    </div> : <div className="col scroll" style={{ maxHeight: '52vh' }}>
      {list.length === 0 && <div className="dim">{tab === 'act' ? 'Keine aktiven Quests. Verfügbare Quests findest du im nächsten Reiter.' : 'Keine Quests in dieser Kategorie.'}</div>}
      {list.map(q => <button key={q.id} type="button" className="btn row" style={{ textAlign: 'left' }} onClick={() => setSelected(q.id)}>
        <b className="grow">{q.name}</b><span className="pill">{questCategory[q.type]}</span>
        {c.quests[q.id]?.state === 'done' && <span className="pill ok">Abgabebereit</span>}
      </button>)}
    </div>}
  </Win>;
}
void ItemSlot; void Icon; void Bar; void drawBackground; void toast; void CLASS_BASE;
