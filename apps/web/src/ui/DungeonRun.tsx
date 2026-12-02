import { DIFFS, DUNGEON_LAYOUT, dungeonCamera, dungeonX } from '@nam/game-data';
import { useState } from 'react';
import { act, view } from '../game';
const RUNES = ['◆', '▲', '●', '★'];
function Puzzle({ run, fixture }: { run: any; fixture: Point }) {
  const [g, setG] = useState([0, 0, 0]); const hist: { g: number[]; exact: number; near: number }[] = run.puzzle?.hist ?? [];
  return <details className="card" open={hist.length > 0}><summary className="xs">Runenschloss ({hist.length}/{run.puzzle?.max ?? 6} Versuche)</summary>
    <div className="xs dim">Drei Runen, Wiederholung möglich. ✔ = richtige Rune am richtigen Platz, ~ = richtige Rune am falschen Platz. Bei Misserfolg löst die Falle aus.</div>
    <div className="row wrap">{g.map((v, i) => <button key={i} className="pill-btn" onClick={() => setG(g.map((x, k) => k === i ? (x + 1) % 4 : x))}>{RUNES[v]}</button>)}<button className="pill-btn" onClick={() => interactAt(fixture, 'dungeonPuzzle', 8, { guess: g })}>Prüfen</button></div>
    {hist.map((h, i) => <div key={i} className="xs">{h.g.map(v => RUNES[v]).join(' ')} · ✔{h.exact} ~{h.near}</div>)}</details>;
}

type Point = { x: number; y: number };

function interactAt(point: Point, type: string, range: number, fields = {}) {
  const snapshot = view.snap;
  const player = snapshot?.players.find((p: Point & { id: string }) => p.id === view.me);
  if (!player) return;
  if (Math.hypot(player.x - point.x, (player.y - point.y) * 1.6) <= range) {
    act(type, fields);
  } else {
    act('walk', point);
  }
}

export function DungeonRunBar({ run, me }: { run: any; me: string }) {
  const player = view.snap?.players.find((p: Point & { id: string }) => p.id === me);
  const camera = dungeonCamera(player?.x ?? 0, run.total);
  const relative = (point: Point) => dungeonX(run.room, point.x) - camera;
  const door = { ...DUNGEON_LAYOUT.door, x: dungeonX(run.room, DUNGEON_LAYOUT.door.x) };
  const sideDoor = { ...DUNGEON_LAYOUT.expeditionDoor, x: dungeonX(run.room, DUNGEON_LAYOUT.expeditionDoor.x) };
  const fixture = { ...DUNGEON_LAYOUT.fixture, x: dungeonX(run.room, DUNGEON_LAYOUT.fixture.x) };
  const secret = { ...DUNGEON_LAYOUT.secret, x: dungeonX(run.room, DUNGEON_LAYOUT.secret.x) };
  const secretVisible = run.room === run.frontier && run.secret === 'hidden' && run.looted.includes(me);
  const next = run.secret !== 'fighting' && run.room === run.frontier && run.cleared && !run.done && run.room + 1 < run.total;
  return <>
    <section className="card col" style={{ position: 'absolute', top: 'calc(102px + var(--sat))', left: 8, maxWidth: 'min(320px,58vw)', padding: 6, pointerEvents: 'auto', zIndex: 8 }}>
      <b className="sm">{run.name} · {run.room + 1}/{run.total}</b>
      <span className="xs">{run.done ? 'Dungeon bezwungen. Kehre zur Karte zurück.' : run.trapText ?? run.text}</span>
      <div className="dungeon-minimap" aria-label="Dungeon-Karte">
        {Array.from({ length: run.total }, (_, index) => {
          const known = run.explored.includes(index);
          const title = !known ? 'Unerkundet' : run.checkpoint === index && index > 0 ? 'Rastpunkt' : 'Kammer';
          return <span key={index} data-current={index === run.room} data-known={known} title={title}>{known ? run.checkpoint === index && index > 0 ? '◆' : index + 1 : '?'}</span>;
        })}
      </div>
      <span className="xs dim">{run.title} · {DIFFS[run.diff]?.name}{run.routeName ? ` · ${run.routeName}` : ''}</span>
      {next && run.routeOption && <button className="pill-btn"
        onClick={() => interactAt(sideDoor, 'dungeonNext', 5, { route: 'expedition' })}>
        Expeditionspfad · {run.routeOption}
      </button>}
      {run.hazard && <span className="xs warn" title="Elementarresistenz mindert den Schaden">⚠ {run.hazard.name} ({run.hazard.el})</span>}
      {run.kind === 'trap' && !run.trapDone && <div className="row wrap">
        <button className="pill-btn" onClick={() => interactAt(fixture, 'dungeonTrap', 8, { mode: 'disarm' })}>Entschärfen</button>
        <button className="pill-btn" onClick={() => interactAt(fixture, 'dungeonTrap', 8, { mode: 'evade' })}>Ausweichen</button>
        <button className="pill-btn" onClick={() => interactAt(fixture, 'dungeonTrap', 8, { mode: 'endure' })}>Aushalten</button>
      </div>}
      {run.kind === 'trap' && !run.trapDone && <Puzzle run={run} fixture={fixture} />}
    </section>
    {next && <button className="dungeon-fixture" style={{ left: Math.min(93, relative(DUNGEON_LAYOUT.door)) + '%', top: door.y + '%' }}
      onClick={() => interactAt(door, 'dungeonNext', 5)} title={run.routeOption ? 'Standardweg nehmen' : undefined}>{run.routeOption ? 'Standardweg' : 'Tür'}</button>}
    {run.kind === 'treasure' && !run.looted.includes(me) && <button className="dungeon-fixture"
      style={{ left: relative(DUNGEON_LAYOUT.fixture) + '%', top: fixture.y + '%' }} onClick={() => interactAt(fixture, 'dungeonLoot', 8)}>Truhe</button>}
    {secretVisible && <button className="dungeon-fixture" style={{ left: Math.max(8, relative(DUNGEON_LAYOUT.secret)) + '%', top: secret.y + '%' }}
      onClick={() => interactAt(secret, 'dungeonSecret', 8)}>Wandplatte</button>}
    {run.kind === 'rest' && !run.rested && <button className="dungeon-fixture"
      style={{ left: relative(DUNGEON_LAYOUT.fixture) + '%', top: fixture.y + '%' }} onClick={() => interactAt(fixture, 'dungeonRest', 8)}>Rast</button>}
  </>;
}

export function drawDungeonRoom(ctx: CanvasRenderingContext2D, width: number, height: number, run: { explored: number[]; rooms: string[]; frontier: number; cleared: boolean; done: boolean; room: number }, camera: number) {
  const { chamber, corridor, west, fixture } = DUNGEON_LAYOUT;
  const x = width / 100, y = height / 100;
  ctx.fillStyle = '#090d18';
  ctx.fillRect(0, 0, width, height);
  for (let index = 0; index < run.rooms.length; index++) {
    const offset = dungeonX(index, 0) - camera;
    if (offset >= 100 || offset <= -100) continue;
    if (!run.explored.includes(index)) continue;
    const kind = run.rooms[index];
    const open = index < run.frontier;
    ctx.save();
    ctx.translate(offset * x, 0);
    for (const rect of [chamber, corridor, ...(index ? [west] : [])]) {
      const { x: left, y: top, w, h } = rect;
      ctx.fillStyle = kind === 'boss' ? '#30243e' : '#202a3a';
      ctx.fillRect(left * x, top * y, w * x, h * y);
      ctx.strokeStyle = '#465469';
      ctx.strokeRect(left * x, top * y, w * x, h * y);
      ctx.strokeStyle = '#343f54';
      for (let column = left + 4; column < left + w; column += 4) {
        ctx.beginPath();
        ctx.moveTo(column * x, top * y);
        ctx.lineTo(column * x, (top + h) * y);
        ctx.stroke();
      }
    }
    ctx.fillStyle = '#202a3a';
    ctx.fillRect(83 * x, 69.5 * y, 2 * x, 11 * y);
    if (index) ctx.fillRect(3 * x, 69.5 * y, 2 * x, 11 * y);
    ctx.fillStyle = open ? '#202a3a' : run.cleared && !run.done ? '#4ec9c5' : '#c57568';
    ctx.fillRect(96 * x, 69 * y, 4 * x, 12 * y);
    if (kind === 'trap' || kind === 'boss' || kind === 'rest') {
      ctx.strokeStyle = kind === 'trap' ? '#ee8d51' : kind === 'rest' ? '#6be4da' : '#b967dc';
      ctx.beginPath();
      ctx.ellipse((kind === 'boss' ? 70 : fixture.x) * x, fixture.y * y, 9 * x, 6 * y, 0, 0, 2 * Math.PI);
      ctx.stroke();
    }
    ctx.restore();
  }
}
