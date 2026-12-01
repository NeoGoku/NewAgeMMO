# Astra-Fortschritt

| Bereich | Stand | Nachweis oder offene Abnahme |
|---|---|---|
| Ausgangspunkt | Verifiziert | PR #3 und #12 integriert. Pages und main vor diesem Paket auf b094a231cfaa. |
| Gegnerstufen | Implementiert | Ein Fünftel der regulären Rastergegner wird deterministisch schwach. Normale Reservegegner bleiben am Standort. Ereignisse übernehmen die Kartenstufe beim Instanzstart. Weltbosse behalten ihr Begegnungsmodell. |
| Wiederaufnahme | Implementiert | Die Figur speichert aktive Sperrzeiten gewöhnlicher Begegnungen zusammen mit ihrem Fortschritt. Alte Figuren ohne das Feld starten ohne Sperren. |
| Erreichbarkeit | Teilweise | Stufen 1, 3, 50 und 100 sowie Reservegegner im 150-m-Radius im Servertest. Altspielstand mit gespeicherten Lv20–40-Begegnungen wird bei Lv3 auf ≤ Lv5 (normal) begrenzt (Test in `apps/server/tests/enemy-scaling.ts`). Gebäudezugang, vollständig gesperrtes Gelände und realer GPS-Standort offen. |
| Konten, Mobile, Updates | Teilweise | Vorhandene Systeme aus main übernommen. Startbildschirm-Titel bei 320–430 px Breite passt jetzt (vorher abgeschnitten; Chromium-Emulation, kein Gerät). Konto anlegen und Charakterwahl bei 375 px ohne horizontalen Überlauf geprüft. Geräteabnahme und Update über mehrere Builds offen. |
| P1–P3 | Teilweise | Vorarbeiten siehe HANDOFF_WORLD_EXPANSION.md. Vollständige Spielabnahme und weiterer Ausbau offen. |
| Werkstatt, Begleiter und Ernte | Implementiert | Abbruch erstattet Materialüberlauf per Post. Auftragszeit bleibt erhalten. Futter und Zucht berücksichtigen gewählte Tiere und Energie. Regressionstest workshop-pets. |
| Charakterplätze und Speicherfehler | Implementiert | Alte Figuren erhalten ihre bisherigen Plätze. Beschädigte Speicher werden beim Öffnen abgewiesen. Eine geprüfte Sicherung kann einen beschädigten Solo-Speicher ersetzen. |
| Mietablauf | Implementiert | Mobiliar, Lager und Ernte werden für die Figur gesichert. |

## Sitzung (Stand dieses Pakets)
- Ausgangspunkt: main = f0387aa = deployte Build-ID `f0387aab799c` (version.json geprüft).
- Umgesetzt: Logo-Größe im Startbildschirm (`apps/web/src/styles.css`, `.logo`); Regressionstest für Altspielstände (`apps/server/tests/enemy-scaling.ts`).
- Nicht umgesetzt in dieser Sitzung: P1–P3 (Klassen, Quests, Dungeons, Pets, Berufe, Immobilien, Kartenstile, Luftbilder, Navigation, Weltsimulation). Diese bleiben offen.
- Hinweis: Die Originalaufgabe liegt als Upload vor. Die Abnahmekriterien stehen vollständig im Tracker oben.

## Sitzung 2 (Integration PR #14, Kernschleifen, Bossankündigungen)
- PR #14 (`astra-save-integrity`) auf main (inkl. #15) integriert. Ein Typfehler im `deleteChar`-Rollback (Slot-Zuweisung im falschen Block) wurde korrigiert; er hatte den CI-Lauf von #14 rot gemacht.
- Neu: `apps/server/tests/loops.ts` (Herstellung, Händler, Quest-Abgabe, Attributs-/Trainingspunkte über die echten Handler). Dabei gefundener Fehler behoben: Überlaufpost von Quest-Belohnungen vergab Brief-/Item-Kennungen aus `now()`; mehrere Items in derselben Millisekunde kollidierten (jetzt `uid()`).
- Neu: angekündigte Angriffe (`Mob.windup`, `WINDUP_MS = 1400`): Wuchtschlag/Flächenangriff von Boss, Elite und Phasengegnern werden mit Warnung vorab angezeigt; Betäubung unterbricht, Wegbewegen weicht dem Wuchtschlag aus. Test `tests/boss-telegraph.ts`.
- Mobil: Querformat (667×375): Seitenleiste umbricht in zwei Spalten, Chat-Schaltfläche überdeckt keine Steuerung mehr. Hochformat 375×667: Karte, HUD, fünf Navigationseinträge, Joystick, kein horizontaler Überlauf (Chromium-Emulation, kein Gerät).
- Geprüft, ohne Änderung nötig: acht Klassen mit je 10 Fertigkeiten, alle 15 Fertigkeitstypen im Kampf behandelt; zehn Berufe mit Rezepten bzw. Ressourcenknoten; Reisegeschwindigkeiten (Gehen 5 km/h, Laufen 10 km/h, Fahrzeuge/Reittiere) samt Migration alter Wege (`normalizeTripSpeed`).
- Weiterhin offen: Geräteabnahme iOS/Android, Gebäudezugang, echtes GPS, ALKIS-Lizenz, Sachsen-Luftbild, Mehrspieler (zurückgestellt).
- Stand Sitzung 2: main = `3e35ac8` (PR #16), live verifiziert: `version.json` Build-ID `3e35ac84eaa5`, Pages-Workflow erfolgreich, Assets HTTP 200 (`https://neogoku.github.io/NewAgeMMO/`). PR #14 ist inhaltlich enthalten und kann geschlossen werden.

