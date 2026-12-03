import type { ClassId } from '@nam/shared';
import { CLASS_IDS } from '@nam/shared';
import { QUESTS, type Goal, type QuestDef } from './quests';
/**
 * Kampagne „Zwielichtjahre 2030“ (Urban Fantasy, Stufen 1–100).
 * Zehn Kapitel zu je vier Aufträgen. Alle Aufträge laufen über Mira (Feldfunk) und funktionieren an jedem Ort der Welt:
 * Ziele sind Gegner jeder Art, Ressourcen, Handwerk, Weltereignisse und Handel – nur die Kapitelfinale nennen Bosse.
 * Klassenspezifische Dialoge: `classText` je Klasse und Auftragsrolle.
 */
export type CampaignRole = 'hunt' | 'make' | 'world' | 'finale';
export interface Chapter { n: number; id: string; title: string; ort: string; lvl: number; story: string; finale: { boss?: string; dungeon?: string }; names: [string, string, string, string]; text: [string, string, string, string] }
export const CAMPAIGN_ID = 'zwielicht';
export const CAMPAIGN_TITLE = 'Zwielichtjahre 2030';
export const CHAPTERS: Chapter[] = [
  { n: 1, id: 'z1', title: 'Risse im Asphalt', ort: 'dem Stadtpark', lvl: 1, story: 'Im Frühjahr 2030 flackern Straßenlaternen im Takt eines fremden Herzschlags. Mira sammelt die ersten Meldungen.', finale: { dungeon: 'wurzelhoehle' },
    names: ['Flackernde Laternen', 'Funkmaterial', 'Erste Zeugen', 'Die Wurzelhöhle'],
    text: ['Kleine Wesen kriechen aus den Rissen im Asphalt. Halte sie von den Wohnblöcken fern.', 'Mira baut ein Funknetz aus Sammelgut. Besorge Rohstoffe und stelle etwas her.', 'Das Netz braucht Zeugen: Beteilige dich an einem Weltereignis und verkaufe oder kaufe etwas am Markt.', 'Unter dem Park öffnet sich die Wurzelhöhle. Bring Licht in die Tiefe.'] },
  { n: 2, id: 'z2', title: 'Funkstille', ort: 'den Funkschatten der Vorstädte', lvl: 10, story: 'Die Rufe der Stadt verstummen. Jemand stört das Netz – und es ist kein Mensch.', finale: { boss: 'wurzelkoenig' },
    names: ['Rauschen im Äther', 'Antennenbau', 'Lauter werden', 'Der Wurzelkönig'],
    text: ['Störwesen fressen die Funkmasten an. Erledige sie, bevor das Netz reißt.', 'Neue Antennen brauchen Metall, Holz und Handwerk.', 'Zeige dich: Ein Weltereignis und ein Handel machen dein Signal im Netz hörbar.', 'Der Wurzelkönig hat die Masten umschlungen. Beende sein Rauschen.'] },
  { n: 3, id: 'z3', title: 'Neonbezirke', ort: 'den Neonbezirken', lvl: 20, story: 'Die Technikerunion baut Maschinen, die Äther atmen. Manche davon atmen zurück.', finale: { boss: 'g_fenrir' },
    names: ['Überspannung', 'Ersatzteile', 'Schwarzmarkt-Schaltung', 'Fenrir im Netz'],
    text: ['Infizierte Maschinen streifen durch die Neonbezirke. Schalte sie ab.', 'Die Union braucht Ersatzteile aus Handarbeit und Rohstoffen.', 'Ein Weltereignis stabilisiert das Netz, ein Handel bringt Teile in Umlauf.', 'Der Wolf Fenrir jagt im Datenstrom. Stelle ihn.'] },
  { n: 4, id: 'z4', title: 'Schattenfracht', ort: 'den Hafenvierteln', lvl: 30, story: 'Das Syndikat schmuggelt Ätherkristalle. Wer sie ansieht, hört Stimmen.', finale: { boss: 'omega' },
    names: ['Verlorene Ladung', 'Kristallschliff', 'Hehlerkreise', 'Omega-Prime'],
    text: ['Frachtwächter sind von den Kristallen verdorben. Besiege sie.', 'Schleife, braue und schmiede: Die Kristalle müssen unschädlich werden.', 'Beteilige dich an einem Weltereignis und handle offen am Markt – das Syndikat schaut zu.', 'Die Kriegsmaschine Omega-Prime hört die Stimmen am lautesten. Schalte sie ab.'] },
  { n: 5, id: 'z5', title: 'Die Archive', ort: 'den versiegelten Archiven', lvl: 40, story: 'Der Magierrat öffnet Siegel, die er selbst geschlossen hat. Die Wahrheit über 2030 liegt darunter.', finale: { boss: 'azgoroth' },
    names: ['Siegelbrecher', 'Tinte und Glas', 'Verbotene Bücher', 'Azgoroth erwacht'],
    text: ['Aus den Archiven strömen gebundene Dämonen. Treibe sie zurück.', 'Neue Siegel brauchen Material und Handwerk.', 'Ein Weltereignis zeigt, wo die Siegel brechen. Ein Handel finanziert die Wache.', 'Fürst Azgoroth ist frei. Stelle ihn in der Dämonenkluft.'] },
  { n: 6, id: 'z6', title: 'Stromnetz der Leere', ort: 'dem Stromnetz der Stadt', lvl: 50, story: 'Ganze Stadtteile fallen aus, wenn die Leere am Netz zieht. Mira fährt auf Reserve.', finale: { boss: 'g_ignis' },
    names: ['Blackout', 'Notstrom', 'Gemeinsame Leitung', 'Ignis, der Funkenfürst'],
    text: ['Netzparasiten krabbeln durch die Umspannwerke. Beseitige sie.', 'Notstrom braucht Rohstoffe, Handwerk und gute Hände.', 'Ein Weltereignis speist Energie ein, ein Handel verteilt Bauteile.', 'Ignis brennt sich durch die Leitungen. Lösche ihn.'] },
  { n: 7, id: 'z7', title: 'Kristalltiefen', ort: 'den Kristalltiefen', lvl: 60, story: 'Unter dem Fluss wächst ein Prisma, das jede Stimme der Stadt zurückwirft.', finale: { boss: 'kristallkoenigin' },
    names: ['Echo-Wesen', 'Prismenschliff', 'Stimmen der Stadt', 'Die Kristallkönigin'],
    text: ['Echo-Wesen kopieren Passanten. Spüre die Originale auf und besiege die Kopien.', 'Das Prisma lässt sich nur mit feinstem Handwerk bändigen.', 'Ein Weltereignis bündelt die Stimmen, ein Handel sichert die Vorräte.', 'Die Kristallkönigin trägt das Prisma auf dem Haupt. Zerschlage es.'] },
  { n: 8, id: 'z8', title: 'Himmelsschwur', ort: 'den Dächern der Stadt', lvl: 70, story: 'Himmlische Wächter fordern einen Schwur, den niemand mehr versteht.', finale: { boss: 'seraph' },
    names: ['Gefallene Wächter', 'Windschmiede', 'Der Schwur', 'Seraph Valkyr'],
    text: ['Gefallene Wächter patrouillieren über den Dächern. Hole sie herunter.', 'Für den Himmelsturm braucht es Waffen und Rüstung aus erster Hand.', 'Ein Weltereignis und ein Handel zeigen: Die Stadt hält zusammen.', 'Seraph Valkyr verlangt einen Schwur. Gib ihr stattdessen Widerstand.'] },
  { n: 9, id: 'z9', title: 'Die zweite Dämmerung', ort: 'der gesamten Stadt', lvl: 80, story: 'Die Leere öffnet sich weit. Jeder Bezirk bekommt einen Bruchteil davon ab.', finale: { boss: 'g_aegis' },
    names: ['Dämmerung über der Stadt', 'Letzte Reserven', 'Allianzen', 'Aegis, der Schildwächter'],
    text: ['Leerenbrut besetzt die Straßen. Räume sie bezirksweise.', 'Die Reserven der Stadt müssen aus Rohstoffen, Handwerk und Gemeinschaft kommen.', 'Ein Weltereignis und ein Handel zeigen den Bezirken, dass sie nicht allein sind.', 'Aegis hält das letzte Tor. Überzeuge ihn mit Taten.'] },
  { n: 10, id: 'z10', title: 'Herz der Leere', ort: 'dem Herzen der Leere', lvl: 90, story: 'Das Herz der Leere schlägt im Takt der Laternen aus Kapitel eins. Jetzt schließt sich der Kreis.', finale: { boss: 'voidheart' },
    names: ['Marsch auf den Riss', 'Das letzte Handwerk', 'Chor der Stadt', 'Das Herz der Leere'],
    text: ['Leerenritter sichern den Riss. Brich ihren Ring.', 'Das letzte Siegel braucht Handwerk, Rohstoffe und Geduld.', 'Ein Weltereignis und ein Handel – das Netz der Stadt singt im Chor.', 'Zerstöre das Void-Herz und beende die Zwielichtjahre.'] },
];

/** Klassenstimmen: je Klasse und Rolle eine Zeile. `{ort}` wird durch den Ort des Kapitels ersetzt. */
export const CLASS_VOICE: Record<ClassId, Record<CampaignRole, string>> = {
  dark_mage: { hunt: 'Schatten flüstern dir zu, wo sie in {ort} lauern. Du hörst besser hin als jeder andere.', make: 'Dunkle Magie braucht Substanz. Fokussiere deine Funken auf das Handwerk in {ort}.', world: 'Schatten verbreiten Gerüchte schneller als jedes Netz. Nutze sie in {ort}.', finale: 'Wo das Licht versagt, bist du zu Hause. Führe die Dunkelheit in {ort} gegen ihren Ursprung.' },
  light_mage: { hunt: 'Dein Licht macht Verstecke sichtbar. In {ort} bleibt keine Brut verborgen.', make: 'Klares Licht, klare Arbeit: Veredle die Rohstoffe aus {ort} Schritt für Schritt.', world: 'Wo Licht ist, versammeln sich Menschen. Ruf sie in {ort} zusammen.', finale: 'Du trägst das letzte klare Licht in {ort}. Lass es nicht flackern.' },
  archer: { hunt: 'Aus der Distanz erkennst du Muster, die andere übersehen. In {ort} kennst du jede Bahn.', make: 'Ein guter Pfeil beginnt mit gutem Holz. Sammle und fertige in {ort}.', world: 'Du siehst Ereignisse früher als alle. Sei in {ort} dort, wo es zählt.', finale: 'Ein einziger Schuss kann alles entscheiden. In {ort} musst du ihn finden.' },
  shield_sword: { hunt: 'Schild vor, Klinge dahinter. In {ort} hältst du die Linie.', make: 'Dein Handwerk ist Ausrüstung, die hält. Bau auf, was in {ort} nötig ist.', world: 'Ordnung ist keine Frage des Willens, sondern der Haltung. Zeig sie in {ort}.', finale: 'Du bist der Stahl, an dem sich die Leere bricht. In {ort} wartet die Probe.' },
  dual_sword: { hunt: 'Schnell und leise: In {ort} bist du schon am Ziel, bevor die Brut aufwacht.', make: 'Zwei Klingen, zwei Hände: Sammeln und Schmieden gehen dir leicht von der Hand in {ort}.', world: 'Chancen haben kurze Fenster. In {ort} bist du immer durch.', finale: 'Jeder Schnitt zählt, jeder Schritt ist Tanz. In {ort} entscheidet das Tempo.' },
  healer: { hunt: 'Du hältst andere am Leben, damit sie die Brut in {ort} zurückdrängen können.', make: 'Salben, Tränke, Verbände: In {ort} ist dein Handwerk Lebensrettung.', world: 'Wo Hilfe gebraucht wird, bist du. In {ort} verbindet dein Name die Menschen.', finale: 'Niemand fällt, solange du stehst. In {ort} trägst du die Verantwortung für alle.' },
  summoner: { hunt: 'Deine Begleiter wittern die Brut vor dir. In {ort} jagt ihr als Rudel.', make: 'Auch Begleiter brauchen Material. Arbeite in {ort} für das ganze Rudel.', world: 'Wer Wesen ruft, kennt ihre Wege. In {ort} führst du die anderen.', finale: 'Rufe alles, was du hast. In {ort} zählt das Band zwischen dir und deinen Begleitern.' },
  tank: { hunt: 'Du ziehst die Aufmerksamkeit auf dich, damit andere in {ort} atmen können.', make: 'Schweres Gerät, schwere Arbeit: In {ort} baust du, was trägt.', world: 'Wer Last tragen kann, trägt sie. In {ort} bist du das Rückgrat der Gruppe.', finale: 'Die Leere trifft zuerst dich. In {ort} musst du stehen bleiben.' },
};
export const classLine = (cls: ClassId, role: CampaignRole, ort: string) => CLASS_VOICE[cls][role].replace('{ort}', ort);

const ROLES: CampaignRole[] = ['hunt', 'make', 'world', 'finale'];
const g = (k: Goal['k'], t: string, n: number, label?: string): Goal => ({ k, t, n, label });
const chapterLvl = (c: Chapter, i: number) => c.n === 1 ? [1, 3, 5, 8][i] : c.n === 10 ? [90, 93, 96, 100][i] : c.lvl + [0, 2, 4, 6][i];
export const CAMPAIGN_QUEST_IDS: string[] = [];
export const campaignQuestId = (chapter: number, i: number) => `z${chapter}_${i + 1}`;
for (const c of CHAPTERS) {
  const lv = (i: number) => chapterLvl(c, i);
  const minLevel = (i: number) => c.n === 1 ? undefined : lv(i);
  const goals: Goal[][] = [
    [{ ...g('kill', '*', 6 + c.n * 2, `Besiege Gegner in ${c.ort}`), ...(minLevel(0) ? { minLevel: minLevel(0) } : {}) }],
    [g('gather', '*', 4 + c.n, 'Sammle Ressourcen'), g('craft', '*', 1 + Math.floor(c.n / 3), 'Stelle Gegenstände her')],
    [g('event', '*', 1 + Math.floor(c.n / 4), 'Beteilige dich an einem Weltereignis'), g('trade', '*', 1 + Math.floor(c.n / 5), 'Handle am Markt')],
    c.finale.boss ? [g('boss', c.finale.boss, 1)] : [g('dungeon', c.finale.dungeon!, 8, 'Besiege Gegner in der Wurzelhöhle')],
  ];
  goals.forEach((gs, i) => {
    const id = campaignQuestId(c.n, i); const prev = i === 0 ? (c.n === 1 ? undefined : campaignQuestId(c.n - 1, 3)) : campaignQuestId(c.n, i - 1);
    const classText = Object.fromEntries(CLASS_IDS.map(cls => [cls, classLine(cls, ROLES[i], c.ort)])) as Record<ClassId, string>;
    const q: QuestDef = { id, name: `${c.title}: ${c.names[i]}`, type: 'main', giver: 'mira', turnin: 'mira', lvl: lv(i), ...(prev ? { prereq: prev } : {}), chain: CAMPAIGN_ID,
      desc: i === 0 ? `${c.story} ${c.text[0]}` : c.text[i], offer: i === 0 ? `${c.story} ${c.text[0]}` : c.text[i],
      done: i === 3 ? `Kapitel ${c.n} „${c.title}“ ist abgeschlossen. Die Stadt atmet auf – für den Moment.` : 'Gut gemacht. Ich schreibe es ins Funkbuch.',
      goals: gs, scale: true, mult: i === 3 ? 3 : 1, classText,
      reward: i === 3 ? { items: [{ id: `tome_${Math.min(9, Math.floor(c.lvl / 10) + 1)}`, qty: 2 }, { id: 'tp_scroll', qty: 1 }], stat: c.n >= 5 ? 2 : 1, train: 40 + c.n * 20 } : i === 1 ? { items: [{ id: 'pot_hp_0', qty: 3 }], train: 20 + c.n * 8 } : {} };
    QUESTS[id] = q; CAMPAIGN_QUEST_IDS.push(id);
  });
}
/** Hilfsfunktion für Statusanzeige: Kapitel, in dem ein Charakter gerade steht (erstes nicht abgeschlossenes Kapitel). */
export function campaignProgress(done: string[]) {
  const set = new Set(done); let chapter = 0, quest = 0;
  for (const c of CHAPTERS) { const n = [0, 1, 2, 3].filter(i => set.has(campaignQuestId(c.n, i))).length; if (n === 4) { chapter = c.n; quest = 0; } else { quest = n; break; } }
  return { chapter, quest, total: CAMPAIGN_QUEST_IDS.length, done: CAMPAIGN_QUEST_IDS.filter(id => set.has(id)).length };
}
