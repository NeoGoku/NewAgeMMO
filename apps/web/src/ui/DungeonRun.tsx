import { DIFFS, DUNGEON_LAYOUT } from '@nam/game-data';
import { act, view } from '../game';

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
  const { door, fixture } = DUNGEON_LAYOUT;
  const next = run.cleared && !run.done && run.room + 1 < run.total;
  return <>
    <section className="card col" style={{ position: 'absolute', top: 'calc(102px + var(--sat))', left: 8, maxWidth: 'min(320px,58vw)', padding: 6, pointerEvents: 'auto', zIndex: 8 }}>
      <b className="sm">{run.name} · {run.room + 1}/{run.total}</b>
      <span className="xs">{run.done ? 'Dungeon bezwungen. Kehre zur Karte zurück.' : run.trapText ?? run.text}</span>
      <span className="xs dim">{run.title} · {DIFFS[run.diff]?.name}</span>
      {run.kind === 'trap' && !run.trapDone && <div className="row wrap">
        <button className="pill-btn" onClick={() => interactAt(fixture, 'dungeonTrap', 8, { mode: 'disarm' })}>Entschärfen</button>
        <button className="pill-btn" onClick={() => interactAt(fixture, 'dungeonTrap', 8, { mode: 'evade' })}>Ausweichen</button>
        <button className="pill-btn" onClick={() => interactAt(fixture, 'dungeonTrap', 8, { mode: 'endure' })}>Aushalten</button>
      </div>}
    </section>
    {next && <button className="dungeon-fixture" style={{ left: '91%', top: door.y + '%' }}
      onClick={() => interactAt(door, 'dungeonNext', 5)}>Tür</button>}
    {run.kind === 'treasure' && !run.looted.includes(me) && <button className="dungeon-fixture"
      style={{ left: fixture.x + '%', top: fixture.y + '%' }} onClick={() => interactAt(fixture, 'dungeonLoot', 8)}>Truhe</button>}
    {run.kind === 'rest' && !run.rested && <button className="dungeon-fixture"
      style={{ left: fixture.x + '%', top: fixture.y + '%' }} onClick={() => interactAt(fixture, 'dungeonRest', 8)}>Rast</button>}
  </>;
}

export function drawDungeonRoom(ctx: CanvasRenderingContext2D, width: number, height: number, run: { kind: string; cleared: boolean; done: boolean }) {
  const { chamber, corridor, door, fixture } = DUNGEON_LAYOUT;
  const x = width / 100, y = height / 100;
  const accent = run.kind === 'boss' ? '#b967dc' : '#4ec9c5';
  ctx.save();
  ctx.fillStyle = '#090d18';
  ctx.fillRect(0, 0, width, height);
  for (const rect of [chamber, corridor]) {
    const { x: left, y: top, w, h } = rect;
    ctx.fillStyle = '#202a3a';
    ctx.fillRect(left * x, top * y, w * x, h * y);
    ctx.strokeStyle = '#343f54';
    for (let column = left + 4; column < left + w; column += 4) {
      ctx.beginPath();
      ctx.moveTo(column * x, top * y);
      ctx.lineTo(column * x, (top + h) * y);
      ctx.stroke();
    }
    for (let row = top + 4; row < top + h; row += 4) {
      ctx.beginPath();
      ctx.moveTo(left * x, row * y);
      ctx.lineTo((left + w) * x, row * y);
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#56667c';
    ctx.strokeRect(left * x, top * y, w * x, h * y);
    ctx.lineWidth = 1;
  }
  ctx.fillStyle = '#202a3a';
  ctx.fillRect(83 * x, 69.5 * y, 2 * x, 11 * y);
  ctx.strokeStyle = run.cleared && !run.done ? accent : '#c57568';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo((door.x + 2) * x, 70 * y);
  ctx.lineTo((door.x + 2) * x, 80 * y);
  ctx.stroke();
  if (run.kind === 'trap' || run.kind === 'boss') {
    ctx.strokeStyle = run.kind === 'trap' ? (run.cleared ? '#8294a8' : '#ee8d51') : accent;
    ctx.beginPath();
    ctx.ellipse((run.kind === 'trap' ? fixture.x : 70) * x, fixture.y * y, 9 * x, 6 * y, 0, 0, 2 * Math.PI);
    ctx.stroke();
  }
  ctx.restore();
}
