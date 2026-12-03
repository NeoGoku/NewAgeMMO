// Einführung: Lager in jedem Gelände, Erreichbarkeit, Persistenz, Quest-Kette ohne Sackgassen.
import assert from 'node:assert/strict';
import { haversine, GEO } from '@nam/shared';
import { MOBS, NODES, QUESTS, TUTORIAL_QUESTS, ITEMS, RECIPES, NPCS } from '@nam/game-data';
import { campObjects, ensureCamp, mentorNearby, tutActive, tutorialQuestDone } from '../src/tutorial-camp';
import { geoObjects } from '../src/geo-world';
import { newChar } from '../src/chars';

const mk = (lat: number, lon: number) => {
  const c = newChar('acc', 'Tester', 'archer', { skin: 0, hair: 0, hairColor: 0, face: 0 } as any);
  return { c, dirty: false, geo: { has: true, lat, lon }, online: false } as any;
};
// Stadt, Dorf, Feld in Mecklenburg, Alpen, Meer, Datumsgrenze.
for (const [lat, lon] of [[52.2689, 10.5268], [53.50, 12.50], [46.5, 10.2], [54.9, 7.2], [0, -170], [-33.9, 151.2], [64.1, -21.9]]) {
  const p = mk(lat, lon);
  assert.ok(tutActive(p), 'Neue Figur startet mit Einführung');
  const objs = campObjects(p, lat, lon);
  const kinds = (k: string) => objs.filter(o => o.k === k).length;
  assert.equal(kinds('npc'), 1, `Mentorin @${lat},${lon}`); assert.ok(kinds('mob') >= 5, 'Ratten'); assert.ok(kinds('node') >= 6, 'Rohstoffe'); assert.equal(kinds('station'), 1);
  assert.ok(objs.every(o => haversine(lat, lon, o.lat, o.lon) < 400), 'Alles in Laufweite');
  assert.ok(objs.every(o => o.id.includes(p.c.id)), 'persönliche IDs');
  const npc = objs.find(o => o.k === 'npc')!;
  assert.ok(haversine(lat, lon, npc.lat, npc.lon) > 20, 'Mentorin liegt ein Stück entfernt (Bewegung wird gelernt)');
  // Karte liefert die Objekte und Interaktion ist nach Annäherung möglich
  const visible = geoObjects(lat, lon, GEO.viewM, Date.now(), 1, undefined, objs);
  assert.ok(visible.some(o => o.def === 'mentor' && o.id.startsWith('tc:')), 'Mentorin erscheint in geoObjects');
  p.geo.lat = npc.lat; p.geo.lon = npc.lon;
  assert.ok(mentorNearby(p, 'mentor'), 'Mentorin ansprechbar'); assert.ok(!mentorNearby(p, 'orwin'));
  assert.ok(haversine(npc.lat, npc.lon, objs.find(o => o.k === 'station')!.lat, objs.find(o => o.k === 'station')!.lon) < GEO.interactM, 'Werkbank in Reichweite');
}
// Lager wandert mit (Teleport/Reise) und bleibt persistent gespeichert
{
  const p = mk(52.27, 10.53); const a = ensureCamp(p, 52.27, 10.53)!; assert.ok(p.dirty);
  assert.deepEqual(ensureCamp(p, 52.2701, 10.5301), a, 'Lager bleibt');
  const b = ensureCamp(p, 48.1, 11.5)!; assert.ok(haversine(48.1, 11.5, b.lat, b.lon) < 400, 'Lager folgt weit entfernter Figur');
  assert.deepEqual(JSON.parse(JSON.stringify(p.c)).tut.camp, b, 'Lager überlebt Speichern/Laden');
}
// Alte Figuren ohne Einführung gelten als fertig
{ const p = mk(52, 10); delete p.c.tut; assert.ok(!tutActive(p)); assert.deepEqual(campObjects(p, 52, 10), []); }
// Kette: jede Questvoraussetzung/jedes Ziel ist erfüllbar
{
  let prev = '';
  for (const id of TUTORIAL_QUESTS) {
    const q = QUESTS[id]; assert.ok(q, id); assert.equal(q.giver, 'mentor'); assert.equal(q.turnin, 'mentor'); assert.equal(q.prereq ?? '', prev); prev = id;
    for (const g of q.goals) {
      if (g.k === 'kill') assert.ok(MOBS[g.t] && MOBS[g.t].role === 'normal', 'Ziel-Monster ' + g.t);
      if (g.k === 'collect') assert.ok(Object.values(NODES).some(n => n.yield === g.t), 'Rohstoff ' + g.t);
    }
    for (const it of q.reward.items ?? []) assert.ok(ITEMS[it.id], 'Belohnung ' + it.id);
  }
  const t3 = QUESTS.t3; assert.equal(t3.goals[0].k, 'craft');
  assert.ok(RECIPES.r_pot_hp_0 && !RECIPES.r_pot_hp_0.hidden && RECIPES.r_pot_hp_0.in.every(i => i.id === 'm_herb_0'), 'Trank aus Kräutern');
  assert.ok(QUESTS.t2.reward.items!.some(i => i.id === 'm_herb_0' && i.qty >= 2), 'Kräuter für den Trank bleiben nach Abgabe übrig');
  assert.ok(NPCS.mentor);
  const p = mk(52, 10); tutorialQuestDone(p, 't1');
  assert.ok(p.c.inventory.some((i: any) => i.id === 'a_chest_cloth_0') || p.c.mail.length, 'Starterrüstung (Bogenschütze: Stoff)');
  tutorialQuestDone(p, 't4'); assert.ok(p.c.tut!.step >= 9);
}
console.log('✓ Einführung: Lager überall, Mentorin erreichbar, persistent, Kette erfüllbar');
