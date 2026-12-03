import { BAL, type ClassId } from '@nam/shared';
import { PET_STANCES, CAMPAIGN_QUEST_IDS, CHAPTERS, COLLECTIONS, COLLECTION_BY_ID, CONTRACT_KILL_MIN_LEVEL, CONTRACT_KINDS, DEPTH, ITEMS, MARK_ID, MARK_SHOP, MASTERY_MAX, MASTERY_XP,
  affixesFor, campaignProgress, campaignQuestId, contractsFor, dayOf, masteryNeed, masteryRank, masteryReward, masteryTitle, weekIndex, type CollectionDef } from '@nam/game-data';
import { H } from './handlers';
import { invAdd, invCount, invRemove, mailOverflow, addTrainExp } from './chars';
import { publishProgress } from './character-save';
import { onProgress, type ProgressKind } from './progress-hooks';
import { questEvent } from './quests';
import { now, sys, type Player } from './state';

const S = (v: any, n = 64) => (typeof v === 'string' ? v.slice(0, n) : '');
const MARK_FIELD = 'col:';

// ---- Klassenmeisterschaft ----
const mastery = (p: Player) => (p.c.mastery ||= { xp: 0, claimed: 0 });
export function masteryGain(p: Player, xp: number) {
  const m = mastery(p), before = masteryRank(m.xp);
  m.xp += xp; const after = masteryRank(m.xp);
  if (after > before) sys(p, `Meisterschaft: Rang ${after} erreicht (${masteryTitle(p.c.cls as ClassId, after)}). Abholen unter „Mehr › Fortschritt“.`, 'quest');
  p.dirty = true;
}
function masteryView(p: Player) {
  const m = mastery(p), rank = masteryRank(m.xp), cls = p.c.cls as ClassId;
  return { cls, xp: m.xp, rank, max: MASTERY_MAX, claimed: m.claimed, need: rank < MASTERY_MAX ? masteryNeed(rank + 1) : null, floor: rank > 0 ? masteryNeed(rank) : 0,
    ranks: Array.from({ length: MASTERY_MAX }, (_, i) => ({ rank: i + 1, title: masteryTitle(cls, i + 1), need: masteryNeed(i + 1), reward: masteryReward(i + 1) })) };
}

// ---- Sammlungen ----
function collectionHave(p: Player, c: CollectionDef): string[] {
  if (c.kind === 'kills') return c.ids.filter(id => (p.c.kills[id] ?? 0) > 0);
  if (c.kind === 'species') return c.ids.filter(id => p.c.pets.some(x => x.species === id) || p.c.choices[`species:${id}`] === '1');
  if (c.kind === 'clears') return c.ids.filter(id => { const [loc, diff] = id.split(':'); return +(p.c.choices[`dungeonClears:${loc}:${diff}`] || 0) > 0; });
  return c.ids.filter(id => p.c.questsDone.includes(id));
}
const collectionClaimed = (p: Player, id: string) => p.c.choices[MARK_FIELD + id] === '1';
export function noteSpecies(p: Player) { for (const pet of p.c.pets) p.c.choices[`species:${pet.species}`] = '1'; }
const collectionView = (p: Player, c: CollectionDef) => { const have = collectionHave(p, c); return { id: c.id, cat: c.cat, name: c.name, desc: c.desc, have: have.length, total: c.ids.length, claimed: collectionClaimed(p, c.id), reward: c.reward, missing: c.ids.length <= 24 ? c.ids.filter(x => !have.includes(x)) : undefined }; };

// ---- Endgame-Verträge ----
function contractState(p: Player) {
  const day = dayOf(now()); let c = p.c.contracts;
  if (!c || c.day !== day) { c = p.c.contracts = { day, prog: {}, claimed: [] }; p.dirty = true; }
  return c;
}
const contractView = (p: Player) => {
  const st = contractState(p);
  return contractsFor(st.day).map(k => ({ id: k.id, name: k.name, desc: k.desc.replace('{n}', String(k.n)), n: k.n, prog: Math.min(k.n, st.prog[k.id] ?? 0), marks: k.marks, gold: k.gold, claimed: st.claimed.includes(k.id) }));
};
function contractProgress(p: Player, kind: ProgressKind, target: string, n: number) {
  if (p.c.level < BAL.maxLevel) return;
  const st = contractState(p);
  if (kind === 'kill') { const lvl = Number(target.split(':')[1]); if (!(lvl >= CONTRACT_KILL_MIN_LEVEL)) return; }
  let changed = false;
  for (const k of contractsFor(st.day)) {
    if (k.src !== kind || st.claimed.includes(k.id) || (st.prog[k.id] ?? 0) >= k.n) continue;
    st.prog[k.id] = Math.min(k.n, (st.prog[k.id] ?? 0) + n); changed = true;
    if (st.prog[k.id] >= k.n) sys(p, `Weltenvertrag erfüllt: ${k.name}. Abholen unter „Mehr › Fortschritt“.`, 'quest');
  }
  if (changed) p.dirty = true;
}

export function registerProgress9() {
  onProgress((p, kind, target, n) => {
    if (kind === 'event' || kind === 'trade') questEvent(p, kind, target, n);
    if (kind === 'kill') { const [role] = target.split(':'); masteryGain(p, role === 'boss' ? MASTERY_XP.boss : role === 'elite' ? MASTERY_XP.elite : MASTERY_XP.kill); }
    else if (kind === 'dungeon') masteryGain(p, MASTERY_XP.dungeon);
    else if (kind === 'chapter') masteryGain(p, MASTERY_XP.chapter);
    contractProgress(p, kind, target, n);
  });

  H.campaignInfo = p => {
    const prog = campaignProgress(p.c.questsDone);
    return { title: 'Zwielichtjahre 2030', ...prog,
      chapters: CHAPTERS.map(c => { const done = [0, 1, 2, 3].filter(i => p.c.questsDone.includes(campaignQuestId(c.n, i))).length; const active = [0, 1, 2, 3].map(i => campaignQuestId(c.n, i)).find(id => p.c.quests[id]);
        return { n: c.n, id: c.id, title: c.title, lvl: c.lvl, story: c.story, done, total: 4, active: active ?? null, locked: p.c.level < c.lvl }; }),
      ids: CAMPAIGN_QUEST_IDS, radio: !!(p.geo?.on && p.geo.has) };
  };

  H.masteryInfo = p => masteryView(p);
  H.masteryClaim = p => {
    const m = mastery(p), rank = masteryRank(m.xp); if (m.claimed >= rank) return 'Keine neue Belohnung';
    publishProgress(p, () => {
      for (let r = m.claimed + 1; r <= rank; r++) {
        const rw = masteryReward(r); p.c.gold += rw.gold; addTrainExp(p, rw.train); p.c.statPoints += rw.stat;
        if (rw.title) { const t = masteryTitle(p.c.cls as ClassId, r); if (!p.c.titles.includes(t)) p.c.titles.push(t); }
        sys(p, `Meisterschaft Rang ${r}: +${rw.gold} Gold${rw.stat ? `, +${rw.stat} Attributpunkt` : ''}${rw.title ? `, Titel „${masteryTitle(p.c.cls as ClassId, r)}“` : ''}`, 'quest');
      }
      m.claimed = rank; p.dirty = true;
    });
    return { ok: true };
  };

  H.collectionInfo = p => { noteSpecies(p); return { collections: COLLECTIONS.map(c => collectionView(p, c)) }; };
  H.collectionClaim = (p, m) => {
    const c = COLLECTION_BY_ID[S(m.id, 40)]; if (!c) return 'Unbekannte Sammlung'; noteSpecies(p);
    if (collectionClaimed(p, c.id)) return 'Bereits abgeholt';
    if (collectionHave(p, c).length < c.ids.length) return 'Sammlung ist noch nicht vollständig';
    publishProgress(p, () => {
      p.c.choices[MARK_FIELD + c.id] = '1'; p.c.gold += c.reward.gold; addTrainExp(p, c.reward.train); p.c.statPoints += c.reward.stat;
      if (c.reward.title && !p.c.titles.includes(c.reward.title)) p.c.titles.push(c.reward.title);
      sys(p, `Sammlung „${c.name}“ vollständig: +${c.reward.gold} Gold${c.reward.title ? `, Titel „${c.reward.title}“` : ''}`, 'quest'); p.dirty = true;
    });
    return { ok: true };
  };

  H.contractInfo = p => ({ eligible: p.c.level >= BAL.maxLevel, contracts: contractView(p), marks: invCount(p.c, MARK_ID),
    shop: MARK_SHOP.map(e => ({ id: e.id, name: e.name, cost: e.cost, title: e.title, owned: e.title ? p.c.titles.includes(e.title) : undefined })),
    depth: { max: DEPTH.max, minLevel: DEPTH.minLevel, chosen: Number(p.c.choices.dungDepth) || 0, affixes: affixesFor(weekIndex(now())).map(a => ({ id: a.id, name: a.name, desc: a.desc })), week: weekIndex(now()) },
    best: Object.fromEntries(Object.entries(p.c.choices).filter(([k]) => k.startsWith('depthBest:')).map(([k, v]) => [k.slice(10), +v])) });
  H.contractClaim = (p, m) => {
    if (p.c.level < BAL.maxLevel) return `Nur auf Stufe ${BAL.maxLevel}`;
    const st = contractState(p), k = contractsFor(st.day).find(x => x.id === S(m.id, 16)); if (!k) return 'Heute nicht verfügbar';
    if (st.claimed.includes(k.id)) return 'Bereits abgeholt'; if ((st.prog[k.id] ?? 0) < k.n) return 'Noch nicht erfüllt';
    publishProgress(p, () => {
      st.claimed.push(k.id); p.c.gold += k.gold; const left = invAdd(p.c, MARK_ID, k.marks); if (left > 0) mailOverflow(p.c, MARK_ID, left);
      masteryGain(p, MASTERY_XP.contract); sys(p, `Vertrag „${k.name}“: +${k.gold} Gold, +${k.marks} Zwielichtmarken`, 'loot'); p.dirty = true;
    });
    return { ok: true };
  };
  H.contractBuy = (p, m) => {
    const e = MARK_SHOP.find(x => x.id === S(m.id, 16)); if (!e) return 'Unbekannt';
    if (e.title && p.c.titles.includes(e.title)) return 'Bereits freigeschaltet';
    if (invCount(p.c, MARK_ID) < e.cost) return `Es fehlen Marken (${invCount(p.c, MARK_ID)}/${e.cost})`;
    if (e.item && !ITEMS[e.item.id]) return 'Nicht verfügbar';
    publishProgress(p, () => {
      invRemove(p.c, MARK_ID, e.cost);
      if (e.item) { const left = invAdd(p.c, e.item.id, e.item.qty, (e.item.rar ?? 0) as 0); if (left > 0) mailOverflow(p.c, e.item.id, left); }
      if (e.title) p.c.titles.push(e.title);
      sys(p, `Erworben: ${e.name}`, 'loot'); p.dirty = true;
    });
    return { ok: true };
  };

  H.petStance = (p, m) => {
    const pet = p.c.pets.find(x => x.uid === S(m.uid)); const stance = S(m.stance, 12); if (!pet || pet.hatchAt) return 'Nicht möglich';
    if (!Object.hasOwn(PET_STANCES, stance)) return 'Unbekannte Haltung';
    pet.stance = stance as 'balanced'; p.dirty = true; return { ok: true };
  };
}
