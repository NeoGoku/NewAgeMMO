import { haversine, hash32, type GeoObj } from '@nam/shared';
/**
 * Ambiente NPCs: Abenteurer, fahrende Händler, Wachen und Bürger. Rein zustandslos: Position und Tätigkeit sind eine
 * Funktion von (Zelle, Zeit), also ohne Speicher, ohne Schleifen über alle Spieler und nur für Zellen im Sichtradius
 * (regionale Aktivierung). NPCs sind sichtbare Kulisse: sie besiegen, sammeln oder erhalten nichts, das Spielern gehört,
 * und zählen für keine Quest. Ziele stammen aus echten Objekten der Umgebung (Siedlungen, Monster, Ressourcen).
 */
export const WANDERER = { cellDeg: .01, maxPerView: 14, maxPerCell: 2, walkMps: { adventurer: 1.5, merchant: 1.1, patrol: 1.3, citizen: .9 } as Record<string, number> };
const FIRST = ['Kaelen', 'Mirel', 'Torvin', 'Iska', 'Branko', 'Selene', 'Orlan', 'Yara', 'Dorian', 'Ressa', 'Falk', 'Nuri', 'Ansgar', 'Lio', 'Maren', 'Teodor'];
const TITLE = ['Dunkelmagier', 'Lichtmagierin', 'Bogenschütze', 'Schildkämpferin', 'Klingentänzer', 'Heilerin', 'Beschwörer', 'Wächterin'];
type P = [number, number];
interface Leg { at: P; act: string; dwell: number }
const km = (a: P, b: P) => haversine(a[0], a[1], b[0], b[1]);

function nearest(objs: readonly GeoObj[], at: P, pred: (o: GeoObj) => boolean, maxM: number): GeoObj | undefined {
  let best: GeoObj | undefined, bd = maxM;
  for (const o of objs) { if (!pred(o)) continue; const d = km(at, [o.lat, o.lon]); if (d < bd) { bd = d; best = o; } }
  return best;
}
/** Position und Tätigkeit auf einer Wegfolge zur Zeit t (Rundlauf). */
export function itineraryAt(legs: Leg[], speed: number, seed: number, t: number) {
  const segs = legs.map((leg, i) => { const next = legs[(i + 1) % legs.length]; return { leg, next, walk: Math.max(20_000, km(leg.at, next.at) / speed * 1000) }; });
  const period = segs.reduce((s, x) => s + x.leg.dwell + x.walk, 0);
  let ph = (t + (seed % period)) % period;
  for (const s of segs) {
    if (ph < s.leg.dwell) return { at: s.leg.at, act: s.leg.act, moving: false, dest: s.next.at, eta: 0 };
    ph -= s.leg.dwell;
    if (ph < s.walk) { const f = ph / s.walk; return { at: [s.leg.at[0] + (s.next.at[0] - s.leg.at[0]) * f, s.leg.at[1] + (s.next.at[1] - s.leg.at[1]) * f] as P, act: s.next.act.startsWith('Rastet') || s.next.act.startsWith('Besucht') ? `Unterwegs nach ${s.next.act.split(' ').slice(1).join(' ')}` : `Unterwegs: ${s.next.act}`, moving: true, dest: s.next.at, eta: Math.round(s.walk - ph) }; }
    ph -= s.walk;
  }
  return { at: legs[0].at, act: legs[0].act, moving: false, dest: legs[0].at, eta: 0 };
}

export function wanderers(lat: number, lon: number, radius: number, t: number, around: readonly GeoObj[]): GeoObj[] {
  const out: { o: GeoObj; d: number }[] = [];
  const step = WANDERER.cellDeg, dLat = radius / 111320 + step, dLon = radius / (111320 * Math.max(.2, Math.cos(lat * Math.PI / 180))) + step;
  const settlements = around.filter(o => o.k === 'city' || o.k === 'npc' || (o.k === 'poi' && o.name));
  const mobs = around.filter(o => o.k === 'mob' && o.role !== 'boss' && !o.extra?.regionalEvent).map(o => o.extra?.roam ? { ...o, lat: o.extra.roam.lat, lon: o.extra.roam.lon } : o), // Heimatpunkt: stabile Ziele trotz streifender Monster
     nodes = around.filter(o => o.k === 'node');
  for (let r = Math.floor((lat - dLat) / step); r <= Math.floor((lat + dLat) / step); r++) for (let c = Math.floor((lon - dLon) / step); c <= Math.floor((lon + dLon) / step); c++) {
    const seed = hash32(`wd:${r}:${c}`); const center: P = [(r + .5) * step, (c + .5) * step];
    const d = km([lat, lon], center); if (d > radius + 600) continue;
    const city = settlements.find(o => o.k === 'city' && km(center, [o.lat, o.lon]) < (o.r ?? 0) + 400);
    const n = city ? 2 : seed % 5 < 2 ? 1 : 0; // Städte belebter, ländlich vereinzelt
    for (let i = 0; i < Math.min(n, WANDERER.maxPerCell); i++) {
      const s = hash32(`wd:${r}:${c}:${i}`); const kindRoll = s % 10;
      const home = nearest(settlements, center, () => true, 1500); const homePos: P = home ? [home.lat, home.lon] : center;
      const homeName = home?.name ?? 'dem Rastplatz';
      let legs: Leg[], def: string, name: string;
      if (city && kindRoll < 3) { // Wache: Rundgang um die Stadt
        const rad = Math.max(60, (city.r ?? 200) * .6) / 111320;
        const ring = (k: number): P => [city.lat + Math.sin(k * 1.57 + s % 6) * rad, city.lon + Math.cos(k * 1.57 + s % 6) * rad / Math.max(.2, Math.cos(city.lat * Math.PI / 180))];
        legs = [0, 1, 2, 3].map(k => ({ at: ring(k), act: 'Patrouilliert', dwell: 20_000 })); def = 'patrol'; name = `Stadtwache ${FIRST[s % FIRST.length]}`;
      } else if (city && kindRoll < 6) { // Bürger: zwischen Ort und Treffpunkt
        const other = nearest(settlements, center, o => o !== home, 800);
        legs = [{ at: homePos, act: `Rastet in ${homeName}`, dwell: 60_000 }, { at: other ? [other.lat, other.lon] : [homePos[0] + .0012, homePos[1] + .0009], act: `Besucht ${other?.name ?? 'den Markt'}`, dwell: 50_000 }]; def = 'citizen'; name = `Bürger ${FIRST[s % FIRST.length]}`;
      } else if (kindRoll < 7 && !city) { // Fahrender Händler zwischen zwei Siedlungen
        const far = nearest(settlements, center, o => o !== home, 3000) ?? home;
        if (!far) continue;
        legs = [{ at: homePos, act: `Rastet in ${homeName}`, dwell: 90_000 }, { at: [far.lat, far.lon], act: `Besucht ${far.name}`, dwell: 90_000 }]; def = 'merchant'; name = `Fahrender Händler ${FIRST[s % FIRST.length]}`;
      } else { // Abenteurer: Siedlung → Jagdgrund → Fundort → Siedlung
        const m = nearest(mobs, center, () => true, 900), nd = nearest(nodes, center, () => true, 900);
        if (!m && !nd) continue;
        legs = [{ at: homePos, act: `Rastet in ${homeName}`, dwell: 60_000 }];
        if (m) legs.push({ at: [m.lat, m.lon], act: `Jagt ${m.name.replace(/^.*· /, '')}`, dwell: 75_000 });
        if (nd) legs.push({ at: [nd.lat, nd.lon], act: `Sammelt ${nd.name}`, dwell: 60_000 });
        def = 'adventurer'; name = `${FIRST[s % FIRST.length]} (${TITLE[(s >>> 4) % TITLE.length]})`;
      }
      const w = itineraryAt(legs, WANDERER.walkMps[def], s, t);
      const dist = km([lat, lon], w.at); if (dist > radius) continue;
      out.push({ d: dist, o: { id: `w:${r}:${c}:${i}`, k: 'wanderer', def, lat: w.at[0], lon: w.at[1], name: `NPC · ${name}`, extra: { npc: true, act: w.act, moving: w.moving, dest: w.dest, eta: w.eta } } });
    }
  }
  return out.sort((a, b) => a.d - b.d).slice(0, WANDERER.maxPerView).map(x => x.o);
}
