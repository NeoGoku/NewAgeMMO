import { Ctx, TAU, blob, poly, glow, shade, mix, alpha, lg, rr, star, pr } from './util';

const sin = Math.sin;
const bx = (c: Ctx, x: number, y: number, w: number, h: number, col: string, r = 3) => { c.fillStyle = lg(c, x, y, x + w * .3, y + h, 0, shade(col, .28), 1, shade(col, -.3)); c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); c.strokeStyle = shade(col, -.7); c.lineWidth = 1.3; c.stroke(); };
type FDraw = (c: Ctx, w: number, h: number, col: string, t: number) => void;
const FD: Record<string, FDraw> = {
  bed: (c, w, h, col) => { bx(c, 0, h * .35, w, h * .65, '#6a4a2a'); bx(c, 2, h * .2, w - 4, h * .55, '#e8e4f0', 4); bx(c, 2, h * .45, w - 4, h * .38, col, 4); bx(c, 4, h * .22, w * .22, h * .22, '#fff', 5); c.fillStyle = alpha('#fff', .25); c.fillRect(w * .4, h * .5, 2, h * .28); bx(c, 0, h * .08, w * .06, h * .9, '#5a3a1a', 2); },
  sofa: (c, w, h, col) => { bx(c, 0, h * .15, w, h * .6, shade(col, -.1), 8); bx(c, w * .04, h * .42, w * .92, h * .42, col, 6); for (const s of [0, 1]) bx(c, s ? w - w * .1 : 0, h * .3, w * .1, h * .55, shade(col, -.05), 5); c.fillStyle = '#2a1a1a'; c.fillRect(w * .08, h * .85, 4, h * .15); c.fillRect(w * .9, h * .85, 4, h * .15); c.strokeStyle = alpha('#000', .25); c.beginPath(); c.moveTo(w / 2, h * .45); c.lineTo(w / 2, h * .82); c.stroke(); },
  table: (c, w, h, col) => { c.fillStyle = shade(col, -.4); c.fillRect(w * .1, h * .5, 5, h * .5); c.fillRect(w * .9 - 5, h * .5, 5, h * .5); c.fillRect(w * .3, h * .5, 4, h * .45); bx(c, 0, h * .3, w, h * .22, col, 4); blob(c, w * .3, h * .24, 6, 4, '#e8d8c0'); blob(c, w * .65, h * .22, 5, 5, '#d85a4a'); },
  chair: (c, w, h, col) => { c.fillStyle = shade(col, -.4); c.fillRect(w * .15, h * .6, 4, h * .4); c.fillRect(w * .75, h * .6, 4, h * .4); bx(c, w * .1, h * .08, w * .22, h * .6, shade(col, -.1), 3); bx(c, w * .1, h * .52, w * .8, h * .16, col, 3); },
  shelf: (c, w, h, col) => { bx(c, 0, 0, w, h, shade(col, -.2), 3); c.fillStyle = '#1a1210'; c.fillRect(4, 4, w - 8, h - 8); for (let r = 0; r < 3; r++) { const y = 5 + r * (h - 10) / 3; c.fillStyle = col; c.fillRect(4, y + (h - 10) / 3 - 3, w - 8, 3); let x = 7; for (let i = 0; x < w - 12; i++) { const bw = 4 + pr(i + r * 9) * 4, bh = (h - 10) / 3 - 7 - pr(i + 3) * 5; c.fillStyle = ['#c04a4a', '#4a7ac0', '#4ac07a', '#c0a04a', '#a04ac0'][(i + r) % 5]; c.fillRect(x, y + (h - 10) / 3 - 3 - bh, bw, bh); x += bw + 1; } } },
  lamp: (c, w, h, col, t) => { glow(c, w / 2, h * .22, w * 1.4, col, .5); c.fillStyle = '#3a3a44'; c.fillRect(w / 2 - 2, h * .3, 4, h * .65); c.beginPath(); c.ellipse(w / 2, h * .95, w * .25, 3, 0, 0, TAU); c.fill(); c.fillStyle = lg(c, 0, h * .05, 0, h * .35, 0, '#fff', 1, col); poly(c, [w * .22, h * .35, w * .78, h * .35, w * .66, h * .06, w * .34, h * .06], c.fillStyle, '#554', 1); void t; },
  neon: (c, w, h, col, t) => { const fl = .85 + .15 * sin(t / 90) * sin(t / 230); glow(c, w / 2, h / 2, w * .8, col, .6 * fl); c.fillStyle = '#10121a'; c.beginPath(); c.roundRect(2, 2, w - 4, h - 4, 6); c.fill(); c.strokeStyle = col; c.lineWidth = 3; c.shadowColor = col; c.shadowBlur = 10; c.beginPath(); c.roundRect(5, 5, w - 10, h - 10, 5); c.stroke(); c.beginPath(); c.moveTo(w * .25, h * .6); c.lineTo(w * .4, h * .3); c.lineTo(w * .55, h * .6); c.lineTo(w * .7, h * .3); c.stroke(); c.shadowBlur = 0; },
  chest: (c, w, h, col) => { bx(c, 0, h * .35, w, h * .65, shade(col, -.15), 3); c.fillStyle = lg(c, 0, 0, 0, h * .4, 0, shade(col, .2), 1, col); c.beginPath(); c.moveTo(0, h * .4); c.quadraticCurveTo(w / 2, -h * .1, w, h * .4); c.fill(); c.strokeStyle = shade(col, -.75); c.lineWidth = 1.4; c.stroke(); c.fillStyle = '#3a3a44'; c.fillRect(0, h * .45, w, 4); c.fillRect(w * .15, h * .15, 4, h * .85); c.fillRect(w * .85 - 4, h * .15, 4, h * .85); c.fillStyle = '#ffd23a'; c.beginPath(); c.roundRect(w / 2 - 4, h * .4, 8, 10, 2); c.fill(); },
  safe: (c, w, h, col) => { bx(c, 0, 0, w, h, col, 5); bx(c, 6, 6, w - 12, h - 12, shade(col, -.15), 3); const cx = w * .6, cy = h / 2, r = Math.min(w, h) * .26; c.fillStyle = lg(c, cx - r, cy - r, cx + r, cy + r, 0, '#e8ecf4', 1, '#6a7080'); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fill(); c.strokeStyle = '#222'; c.lineWidth = 1.5; c.stroke(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6; c.beginPath(); c.moveTo(cx, cy); c.lineTo(cx + Math.cos(a) * r * .8, cy + Math.sin(a) * r * .8); c.stroke(); } c.fillStyle = '#35e0ff'; c.fillRect(10, 12, 8, 4); },
  bench: (c, w, h, col) => { c.fillStyle = '#3a3e48'; c.fillRect(4, h * .5, 6, h * .5); c.fillRect(w - 10, h * .5, 6, h * .5); bx(c, 0, h * .4, w, h * .16, col, 2); bx(c, w * .55, h * .1, w * .3, h * .3, '#4a4e5a', 2); c.fillStyle = '#aab'; c.fillRect(w * .2, h * .3, 5, h * .1); poly(c, [w * .15, h * .4, w * .35, h * .4, w * .33, h * .22, w * .2, h * .22], '#2a2e38'); },
  alch: (c, w, h, col, t) => { bx(c, 0, h * .45, w, h * .55, '#5a4a38', 3); for (const [x, hh, cc] of [[.15, .5, col], [.4, .38, '#ff7ab0'], [.7, .45, '#7ab8ff']] as [number, number, string][]) { c.fillStyle = alpha(cc, .85); c.beginPath(); c.arc(w * x + 5, h * .45 - 7, 7, 0, TAU); c.fill(); c.fillStyle = '#cfe'; c.fillRect(w * x + 3, h * .45 - 22, 4, 10); glow(c, w * x + 5, h * .45 - 8, 14, cc, .35); void hh; } for (let i = 0; i < 3; i++) { const p = (t / 1000 + i * .33) % 1; c.fillStyle = alpha(col, 1 - p); c.beginPath(); c.arc(w * .15 + 5 + sin(p * 6) * 3, h * .1 - p * 12, 2 + p * 2, 0, TAU); c.fill(); } },
  garden: (c, w, h, col) => { bx(c, 0, h * .35, w, h * .65, '#5a3a22', 3); c.fillStyle = '#3a2412'; c.fillRect(4, h * .42, w - 8, h * .5); for (let i = 0; i < 5; i++) { const x = w * (.12 + i * .19); c.strokeStyle = shade(col, -.2); c.lineWidth = 2; c.beginPath(); c.moveTo(x, h * .7); c.lineTo(x + sin(i) * 2, h * .3); c.stroke(); blob(c, x - 3, h * .38, 4, 2.5, col, { rot: -.6 }); blob(c, x + 4, h * .34, 4, 2.5, shade(col, .1), { rot: .6 }); blob(c, x, h * .24, 3, 3, ['#ff7a9a', '#ffd23a', '#c07aff'][i % 3]); } },
  petbed: (c, w, h, col) => { c.fillStyle = lg(c, 0, h * .3, 0, h, 0, shade(col, .2), 1, shade(col, -.3)); c.beginPath(); c.ellipse(w / 2, h * .72, w * .5, h * .28, 0, 0, TAU); c.fill(); c.strokeStyle = shade(col, -.7); c.lineWidth = 1.4; c.stroke(); c.fillStyle = shade(col, .45); c.beginPath(); c.ellipse(w / 2, h * .68, w * .36, h * .17, 0, 0, TAU); c.fill(); c.fillStyle = '#fff'; for (const [x, y] of [[.5, .6], [.4, .66], [.6, .66], [.45, .54], [.55, .54]]) { c.beginPath(); c.arc(w * x, h * y, 2, 0, TAU); c.fill(); } },
  plant: (c, w, h, col, t) => { bx(c, w * .28, h * .62, w * .44, h * .38, '#a05a3a', 3); for (let i = 0; i < 6; i++) { const a = -1.2 + i * .48; c.save(); c.translate(w / 2, h * .64); c.rotate(a + sin(t / 900 + i) * .03); blob(c, 0, -h * .2, w * .12, h * .24, i % 2 ? col : shade(col, .15)); c.restore(); } },
  tree: (c, w, h, col, t) => { bx(c, w * .38, h * .55, w * .24, h * .45, '#6a4a2a', 3); const sw = sin(t / 1000) * 1.5; for (const [x, y, r] of [[.5, .3, .3], [.3, .42, .22], [.7, .42, .22], [.5, .15, .2]]) blob(c, w * x + sw, h * y, w * r, h * r * .9, col); },
  rug: (c, w, h, col) => { c.fillStyle = lg(c, 0, 0, w, h, 0, shade(col, .2), 1, shade(col, -.3)); c.beginPath(); c.roundRect(1, h * .1, w - 2, h * .8, 8); c.fill(); c.strokeStyle = shade(col, .5); c.lineWidth = 2; c.beginPath(); c.roundRect(6, h * .1 + 5, w - 12, h * .8 - 10, 5); c.stroke(); c.strokeStyle = alpha('#fff', .35); c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2, h * .22); c.lineTo(w * .7, h / 2); c.lineTo(w / 2, h * .78); c.lineTo(w * .3, h / 2); c.closePath(); c.stroke(); },
  tv: (c, w, h, col, t) => { glow(c, w / 2, h * .4, w * .7, col, .35); c.fillStyle = '#10121a'; c.beginPath(); c.roundRect(2, 2, w - 4, h * .8, 5); c.fill(); c.fillStyle = lg(c, 0, 0, w, h, 0, alpha(col, .9), 1, alpha(shade(col, -.5), .9)); c.beginPath(); c.roundRect(5, 5, w - 10, h * .8 - 6, 3); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.4; c.beginPath(); for (let i = 0; i < 20; i++) c.lineTo(8 + i * (w - 16) / 19, h * .4 + sin(t / 200 + i * .6) * h * .15); c.stroke(); c.fillStyle = '#3a3e48'; c.fillRect(w / 2 - 6, h * .82, 12, h * .1); c.fillRect(w / 2 - 14, h * .92, 28, h * .06); },
  aquarium: (c, w, h, col, t) => { bx(c, 0, h * .7, w, h * .3, '#2a2e38', 3); c.fillStyle = lg(c, 0, 0, 0, h * .7, 0, alpha(shade(col, .3), .85), 1, alpha(shade(col, -.3), .9)); c.beginPath(); c.roundRect(2, 2, w - 4, h * .7, 4); c.fill(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke(); for (let i = 0; i < 4; i++) { const fx = ((t / 30 * (1 + i * .3) + i * 55) % (w - 20)) + 8, fy = h * (.2 + i * .12) + sin(t / 300 + i) * 3; c.fillStyle = ['#ff9a4a', '#ffd23a', '#ff6a9a', '#7affd0'][i]; c.beginPath(); c.ellipse(fx, fy, 6, 3.5, 0, 0, TAU); c.fill(); poly(c, [fx - 5, fy, fx - 10, fy - 4, fx - 10, fy + 4], c.fillStyle as string); } c.fillStyle = '#3aa86a'; for (let i = 0; i < 4; i++) c.fillRect(8 + i * w * .25, h * .5, 3, h * .2); },
  statue: (c, w, h, col) => { bx(c, w * .1, h * .85, w * .8, h * .15, '#6a6a78', 2); c.fillStyle = lg(c, 0, 0, w, 0, 0, shade(col, .3), 1, shade(col, -.35)); c.beginPath(); c.moveTo(w * .3, h * .85); c.quadraticCurveTo(w * .1, h * .5, w * .38, h * .3); c.lineTo(w * .62, h * .3); c.quadraticCurveTo(w * .9, h * .5, w * .7, h * .85); c.closePath(); c.fill(); c.strokeStyle = shade(col, -.7); c.lineWidth = 1.2; c.stroke(); blob(c, w / 2, h * .22, w * .16, h * .1, col); poly(c, [w * .3, h * .15, w / 2, -h * .02, w * .7, h * .15], shade(col, -.1), shade(col, -.7), 1); c.strokeStyle = '#6a4a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(w * .85, h * .88); c.lineTo(w * .85, h * .3); c.stroke(); glow(c, w * .85, h * .28, 12, '#9ad0ff', .6); },
  piano: (c, w, h, col) => { bx(c, 0, h * .15, w, h * .6, col, 4); bx(c, w * .05, h * .6, w * .9, h * .12, '#f4f4f8', 1); c.fillStyle = '#111'; for (let i = 0; i < 14; i++) if (i % 7 !== 2 && i % 7 !== 6) c.fillRect(w * .05 + i * (w * .9 / 14) + 3, h * .6, 4, h * .07); c.strokeStyle = 'rgba(0,0,0,.4)'; for (let i = 1; i < 14; i++) { c.beginPath(); c.moveTo(w * .05 + i * (w * .9 / 14), h * .6); c.lineTo(w * .05 + i * (w * .9 / 14), h * .72); c.stroke(); } c.fillStyle = '#111'; c.fillRect(w * .1, h * .74, 4, h * .26); c.fillRect(w * .86, h * .74, 4, h * .26); poly(c, [0, h * .15, w, h * .15, w * .85, 0, w * .15, 0], shade(col, .1), '#000', 1); },
  fire: (c, w, h, col, t) => { bx(c, 0, 0, w, h, '#6a5a52', 3); c.fillStyle = '#10080a'; c.beginPath(); c.roundRect(w * .2, h * .3, w * .6, h * .7, [10, 10, 0, 0]); c.fill(); glow(c, w / 2, h * .75, w * .7, '#ff7a2a', .6); for (let i = 0; i < 4; i++) { const fl = sin(t / 80 + i * 1.7); poly(c, [w * (.3 + i * .12), h * .98, w * (.34 + i * .12), h * (.6 - fl * .08 - (i % 2) * .08), w * (.4 + i * .12), h * .98], lg(c, 0, h * .5, 0, h, 0, '#ffd23a', 1, '#d03a1a')); } bx(c, -w * .03, 0, w * 1.06, h * .14, '#8a7a72', 2); },
  desk: (c, w, h, col) => { c.fillStyle = shade(col, -.4); c.fillRect(2, h * .45, 6, h * .55); c.fillRect(w - 8, h * .45, 6, h * .55); bx(c, w * .55, h * .5, w * .4, h * .4, shade(col, -.1), 2); bx(c, 0, h * .3, w, h * .2, col, 3); c.fillStyle = '#10121a'; c.fillRect(w * .15, h * .06, w * .26, h * .22); c.fillStyle = '#35e0ff'; c.fillRect(w * .17, h * .1, w * .22, h * .14); glow(c, w * .28, h * .17, 20, '#35e0ff', .3); blob(c, w * .7, h * .24, 5, 4, '#e8d8c0'); },
  crystal: (c, w, h, col, t) => { glow(c, w / 2, h * .5, w * 1.1, col, .5 + .15 * sin(t / 300)); bx(c, w * .2, h * .85, w * .6, h * .15, '#4a4e5a', 3); for (const [x, hh, wd] of [[.5, .85, .18], [.3, .55, .12], [.7, .6, .13]]) { poly(c, [w * (x - wd), h * .86, w * (x - wd * .5), h * (.86 - hh * .8), w * x, h * (.86 - hh), w * (x + wd * .5), h * (.86 - hh * .8), w * (x + wd), h * .86], lg(c, w * (x - wd), 0, w * (x + wd), 0, 0, shade(col, .5), .5, col, 1, shade(col, -.4)), shade(col, -.6), 1); } },
  box: (c, w, h, col) => { bx(c, 0, h * .1, w, h * .9, col, 3); c.strokeStyle = shade(col, -.5); c.beginPath(); c.moveTo(0, h * .35); c.lineTo(w, h * .35); c.stroke(); },
};
export function drawFurniture(ctx: Ctx, shape: string, x: number, y: number, w: number, h: number, color: string, rot: number, t: number) {
  const s = shape.replace(/^furn_/, ''), fn = FD[s] || FD.box; ctx.save(); ctx.translate(x, y);
  if ((rot & 1) === 1) { ctx.translate(w, 0); ctx.scale(-1, 1); }
  ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(w / 2, h - 1, w * .46, Math.max(2, h * .06), 0, 0, TAU); ctx.fill();
  fn(ctx, w, h, color || '#999', t); ctx.restore();
}
export interface RoomGrid { ox: number; oy: number; cw: number; ch: number; cols: number; rows: number }
export function roomGrid(w: number, h: number, cols = 12, rows = 8): RoomGrid {
  const wallH = h * .22, cell = Math.max(8, Math.floor(Math.min((w - 16) / cols, (h - wallH - 10) / rows)));
  return { ox: Math.round((w - cell * cols) / 2), oy: Math.round(h - cell * rows - 6), cw: cell, ch: cell, cols, rows };
}
export function drawRoom(ctx: Ctx, w: number, h: number, wallColor: string, floorColor: string, t: number, cols = 12, rows = 8) {
  const g = roomGrid(w, h, cols, rows), wy = g.oy;
  ctx.fillStyle = lg(ctx, 0, 0, 0, wy, 0, shade(wallColor, .12), 1, shade(wallColor, -.2)); ctx.fillRect(0, 0, w, wy + 4);
  ctx.fillStyle = alpha(shade(wallColor, -.4), .22); for (let x = 0; x < w; x += 28) ctx.fillRect(x, 0, 2, wy);
  ctx.fillStyle = shade(wallColor, -.45); ctx.fillRect(0, wy - 8, w, 8); ctx.fillStyle = shade(wallColor, .25); ctx.fillRect(0, wy - 8, w, 2);
  // Fenster
  const ww = Math.min(90, w * .12), wh = wy * .5; for (const fx of [w * .2, w * .75]) { const fy = wy * .2; ctx.fillStyle = lg(ctx, 0, fy, 0, fy + wh, 0, '#6ab0f0', 1, '#d8f0ff'); ctx.fillRect(fx - ww / 2, fy, ww, wh); ctx.strokeStyle = shade(wallColor, -.6); ctx.lineWidth = 4; ctx.strokeRect(fx - ww / 2, fy, ww, wh); ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy + wh); ctx.moveTo(fx - ww / 2, fy + wh / 2); ctx.lineTo(fx + ww / 2, fy + wh / 2); ctx.stroke(); const gg = ctx.createLinearGradient(fx - ww / 2, fy, fx + ww / 2, fy + wh); gg.addColorStop(0, 'rgba(255,255,255,.35)'); gg.addColorStop(.4, 'rgba(255,255,255,0)'); ctx.fillStyle = gg; ctx.fillRect(fx - ww / 2, fy, ww, wh); }
  // Boden
  const fl = ctx.createLinearGradient(0, wy, 0, h); fl.addColorStop(0, shade(floorColor, -.2)); fl.addColorStop(1, shade(floorColor, .1)); ctx.fillStyle = fl; ctx.fillRect(0, wy, w, h - wy);
  ctx.strokeStyle = alpha(shade(floorColor, -.5), .55); ctx.lineWidth = 1; ctx.beginPath(); for (let i = 0; i <= g.cols; i++) { ctx.moveTo(g.ox + i * g.cw + .5, g.oy); ctx.lineTo(g.ox + i * g.cw + .5, g.oy + g.rows * g.ch); } for (let j = 0; j <= g.rows; j++) { ctx.moveTo(g.ox, g.oy + j * g.ch + .5); ctx.lineTo(g.ox + g.cols * g.cw, g.oy + j * g.ch + .5); } ctx.stroke();
  ctx.fillStyle = alpha(shade(floorColor, .35), .12); for (let j = 0; j < g.rows; j++) for (let i = 0; i < g.cols; i++) if ((i + j) % 2) ctx.fillRect(g.ox + i * g.cw, g.oy + j * g.ch, g.cw, g.ch);
  // An extended interior has a second room with a central connecting door.
  if (cols >= 16) {
    const divider = g.ox + (cols - 5) * g.cw;
    const opening = g.oy + Math.floor(rows / 2) * g.ch;
    ctx.fillStyle = shade(wallColor, -.35);
    ctx.fillRect(divider - 2, g.oy, 4, opening - g.oy);
    ctx.fillRect(divider - 2, opening + g.ch * 2, 4, g.oy + rows * g.ch - opening - g.ch * 2);
    ctx.fillStyle = shade(wallColor, .35);
    ctx.fillRect(divider - 3, opening - 2, 6, 4);
    ctx.fillRect(divider - 3, opening + g.ch * 2 - 2, 6, 4);
  }
  const vg = ctx.createRadialGradient(w / 2, h * .6, h * .3, w / 2, h * .6, h); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.35)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
  void t; void mix; void rr; void star;
}

export function roomWallControls(w: number, grid: RoomGrid, ids: string[]) {
  const width = Math.min(94, (w - 12) / Math.max(ids.length, 1) - 6);
  const height = Math.min(60, grid.oy - 5);
  return ids.map((id, i) => ({ id, w: width, h: height, y: grid.oy - height, x: (w - ids.length * (width + 6)) / 2 + i * (width + 6) }));
}

export function drawRoomControl(ctx: Ctx, box: ReturnType<typeof roomWallControls>[number], label: string) {
  const { x, y, w, h, id } = box;
  ctx.save();
  ctx.fillStyle = '#28333c';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = '#c9b396';
  ctx.strokeRect(x, y, w, h);
  if (id === 'up' || id === 'down') {
    for (let i = 0; i < 5; i++) {
      const row = id === 'up' ? 4 - i : i;
      const base = y + h * .62;
      ctx.fillStyle = i % 2 ? '#8a7869' : '#ae9a83';
      ctx.fillRect(x + w * .18 + i * w * .13, base - (5 - row) * h * .09, w * .13, (5 - row) * h * .09);
    }
  } else {
    drawFurniture(ctx, id === 'bank' ? 'chest' : 'bench', x + w * .22, y + 3, w * .56, h * .62, '#a88255', 0, 0);
  }
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText(label, x + w / 2, y + h - 4, w - 4);
  ctx.restore();
}
