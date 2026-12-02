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


## Sitzung 3 (Großer Gameplay-Ausbau)
Alle Systeme laufen serverautoritativ, sind deutsch, mobil bedienbar und durch Tests abgedeckt (`npm test` grün: Server-Tests inkl. neuer `crafting.ts` und `dungeon-run.ts`, Web-Tests, Build).

| Bereich | Umgesetzt | Offen / ehrlich begrenzt |
|---|---|---|
| Klassen & Kampf | Fertigkeitsränge 1–5 (+12 % Stärke, −4 % Abklingzeit, −3 % Kosten je Rang; Kosten Gold + Trainings-EXP, Levelgrenze), je Klasse 4 zusätzliche Passive (Lv 20/40/60/90) inkl. neuer Effekte Lebensraub und Dornen, Ausrüstungs-Setboni (3/5/7 Teile gleicher Stufe), Verbesserung +1..+10 mit Risiko. | Keine neuen aktiven Fertigkeiten oder Klassenmodelle; Balance 1–100 nicht neu vermessen (nur bestehende Skalierung `scaleMobStats` genutzt, kein Zeit-bis-Tod-Test). |
| Quests | Wochenquests (Montag-Reset), wiederholbare Hilfsaufträge, Kopfgelder für jeden Gegnertyp (täglich, skaliert), 4 Story-Ketten mit NPC-Texten, 24 Klassenprüfungen (3 weitere je Klasse), Wochen-Regionalquests (an jedem Ort der Welt). Kartennavigation über bestehendes Quest-Pin-System. | Keine verzweigten Dialogbäume; Entscheidungen nur wie bisher (`choice`). |
| Dungeons & Bosse | Raumfolge in Dämonenkluft, Himmelsturm, Void-Herz (6–7 Räume: Kampf, Falle mit 3 Lösungswegen, Schatzkammer, Rast, Boss), Schwierigkeiten Normal/Heroisch/Mythisch (mehr Leben/Schaden, Betäubung/Beschwörung für Bosse, bessere Beute, Levelgrenzen), exklusive Ringe/Amulette/Klassenwaffen, Belohnungslimit je Boss und Schwierigkeit. Solo und Gruppeninstanz (Leiter wählt Stufe). | Neonkrater (Omega-Prime) hat keinen Raumlauf (kein Dungeoneingang). Raumdarstellung ist eine Kartenleiste über der Kampfszene, keine eigene Tilemap. |
| Berufe | Experimentieren zur Rezeptentdeckung (6 Meisterrezept-Linien × 10 Stufen: Verstärkungsstein/-garn, Meisterelixier, Festmahl, Edelfutter, Großsprengsatz), Verbessern über Schmiede/Schneiderei, Fertigungswarteschlange (bestand). | Sammelberufe ohne neue Mechanik; kein Rezepthandel. |
| Pets | Erbliche Eigenschaften (Zucht 70 % / Mutation 15 %), Fähigkeiten je Rolle ab Entwicklungsstufe 1, Fokustraining (max. 40 Punkte), Eigenschaft Glückskind/Weise wirken im Kampf. Beschwörer-Kreaturen bleiben getrennt. | Keine zusätzlichen Arten. |
| Wohnen | Fünf Heim-Werkstätten (Schmiede, Webstuhl, Herd, Tischlerbank, Gehege) schalten Berufe zuhause frei, Obstgarten/mehrere Beete erhöhen den Ertrag, Wohnkomfort (3 Stufen) gibt beim Ausruhen Boni. | Raumgröße bleibt 12×8, keine neue Innenraum-Tilemap. |
| Gilden & Welt | Täglich rotierende Gildenaufträge (Kills, Ernte, Herstellung, Bosse) mit Gildenbelohnung, Hauptquartier Stufe 1–5 (Lager, Skill-Grenze, Einkommen), Stundeneinkommen je Gebiet, vier Fundort-Arten mit Entdeckertiteln, Plünderlager als zweites dynamisches Weltereignis. | Nur 2 umkämpfbare Gebiete (an PvP-Zonen gebunden). Keine Geräteabnahme (iOS/Android), kein Mehrspieler-Hosting. |

## Gameplay-Ausbau Phase 2

- Dungeon-Instanzen verwenden begehbare Kammern mit Gang und Tür. Fallen, Truhen und Raststellen erfordern Nähe. Neonkrater hat einen Karten-Eingang und einen Lauf bis Omega-Prime. Bestehende Schwierigkeiten sowie Solo- und Gruppeninstanzen werden wiederverwendet.
- Alle acht Klassen erhalten eine Angriffs- und eine Schutzfertigkeit. Der Fertigkeitsbaum schaltet die Pfade auf Stufe 20 und 40 frei. Die erste Klassenfertigkeit öffnet ein Kombinationsfenster von sechs Sekunden.
- Immobilien und Mieträume nutzen größenabhängige Raster. Eigentümer können bis zu drei Anbauten hinzufügen. Der Kartenmarker öffnet bewohnbare eigene und gemietete Immobilien direkt. Gildenhäuser wachsen beim Ausbau des Hauptquartiers. Jede Ausbaustufe verlängert die gegnerische Haltezeit um fünf Sekunden.
- Miras Signalgeschichte verzweigt nach der örtlichen Vermessung in eine Kampf- oder Sammelmission. Die Wahl bleibt gespeichert. Klassenprüfungen prüfen die zugehörige Klasse.
- Drei weitere Eroberungspunkte befinden sich in den bestehenden PvP-Gebieten. Fundorte speichern ihre Abklingzeit pro Figur. Ruinen-EXP verwenden den regulären Aufstieg. Seltene Resonanzrisse sind fünfzehn Minuten geöffnet. Verborgene Werkstoffkisten erscheinen innerhalb von 120 m.
- Weitere Abnahme: Geräteprüfung, TTK- und Belohnungsbalance über alle Stufen, räumliche Verbindung mehrerer Dungeon-Kammern auf einer durchgehenden Karte, tieferer Ausbau von Gildenräumen und weiteren Verknüpfungen zwischen Berufen, Ausrüstung und Begleitern.

## Gameplay-Ausbau Phase 3

- Gänge verbinden die bestehenden Dungeon-Kammern auf einer durchgehenden Karte. Die Minikarte deckt Kammern beim Betreten auf. Rast aktiviert einen Prüfpunkt innerhalb der laufenden Instanz. Hinter einer Wandplatte steht je Dungeon ein optionaler Wächter. Truhen, Wächter und Hauptbosse begrenzen ihre Belohnungen je Schwierigkeit auf einen Anspruch pro Tag.
- Je Klasse vier Pfadtalente und drei speicherbare Fertigkeitsleisten. Talentwechsel und Rücksetzung erfolgen außerhalb von Kampfszenen. PvP verwendet die Grundwirkung und Grundkosten der Fertigkeiten.
- Antippbare Treppen, Möbelaktionen und Werkstattmaterial aus der Haustruhe. Gildenhauptquartiere erhalten je nach Ausbaustufe Gildenkasse, Schmiede, Atelier und Versorgungsküche.

## Sitzung 4 (Fortsetzung nach Codex-Limit)
- Codex-Stand `astra-gameplay-phase3` (PR #20: verbundene Dungeon-Kammern, Pfadtalente, Gildenräume, Haus-Interaktionen) vollständig integriert; veraltete Tests (Etage, Kammer-Reichweite, nicht vorhandene Quests) repariert.
- Nachgeliefert: Quests `signals_relay`, `signals_echo`, `signals_hold`, `w_beacon` (Wochen-Leuchtfeuer Lv 100) und die verzweigte Kette „Das Erbe des Rates“ (`erbe_1` → `erbe_rat` / `erbe_schatten`); Gebietsquests mit Zielort funktionieren jetzt für jede Quest (`recordRegionalVisit`).
- Balance 1–100: zentrale Gegnerkurve (`mobHpAt`, `mobAtkAt` in `packages/shared/src/balance.ts`), Leitplanken-Test `tests/balance.ts` (Kampfdauer 0,3–14 s, Überleben 10–200 s, 8–60 Kills je Stufe, alle 8 Klassen, Standardausrüstung, eine Fertigkeit). Gegner sind auf hohen Stufen kürzer, aber gefährlicher.
- Gilden: Gebietsbonus +3 % EXP je gehaltenem Gebiet (max. +15 %) für alle Mitglieder, sichtbar im Gildenfenster.
- Weiterhin offen: Geräteabnahme iOS/Android, echtes GPS, Gebäudezugang, Mehrspieler-Hosting (zurückgestellt). Balance beruht auf Modellrechnung, nicht auf Spielerdaten.

## Sitzung 5 (Virtuelle Routen)
- Ursache: Die Standardroute „Zu Fuß“ fragt ein Straßennetz an. Ohne Routendienst oder Gehwegnetz (außerhalb Braunschweigs, also z. B. Aurelia) lieferte der Server nur einen Fehler, und „Reise starten“ blieb ohne Alternative deaktiviert. Die Luftlinie war nur über einen zweiten Knopf erreichbar.
- Behoben (`apps/web/src/geo/RoutePlanner.tsx`): Scheitert die Straßenroute und ist eine Luftlinie bis 25 km möglich, wechselt der Planer automatisch auf die virtuelle Luftlinie und zeigt den Grund. Fehlt beides, erklärt die Meldung, dass eine Luftlinie bis 25 km möglich ist. Jedes Ziel baut den Planer neu auf, damit kein Zustand aus einer früheren Route übrig bleibt.
- Layout: Das Routenpanel überdeckt auf dem Handy nicht mehr die Kartenbedienelemente (Schließen-Knopf, Auswahl Fortbewegung).
- Geprüft im Chromium (390 px): Vorschau, Neu berechnen, Start, Pause, Fortsetzen, Abbrechen, Stopp; Restdistanz und Ankunftszeit (1,5 km in 19 Min. = Gehtempo 5 km/h).
- Offen: Straßenrouting außerhalb des Braunschweiger Gehwegnetzes setzt einen konfigurierten Routendienst (`VALHALLA_URL`) voraus. GPS-Modus und Geräteabnahme nicht betroffen bzw. nicht geprüft.

## Sitzung 6 (Großer Ausbau, Pakete nacheinander)

### Paket 1 + 3 (Monster, Beute, Ausrüstung) – umgesetzt
- Gegner: +26 normale Gegner (Lücken Stufe 5–98) mit Resistenzen und Schwächen (`MobDef.weak`, `res` negativ = Schwäche, wirkt bereits im Schadensmodell), 7 benannte seltene Gegner, 4 legendäre (streifen kachelweise über die Karte, einzigartige Beute), 8 regionale Gegner (nur im passenden Gelände: Moor, Fels, Wald, Industrie). Neue Gegnerfertigkeiten: Verbrennung (Feuer-DoT), Eisfessel (Verlangsamung), Lebensentzug.
- Spawns: `geo-spawn.ts` (`pickRare`, `pickRegional`, `pickLegendary`); Wasser/Gelände-Prüfung und Stufenausgleich (jede Stufe 1–100 hat einen normalen Gegner ≤ 7 Stufen Abstand, getestet) bleiben unverändert.
- Ausrüstung: zufällige Affixe (15 Arten, 1–4 je Seltenheit), Sockel (Selten 1, Episch 2, Legendär 3, zusätzlich bohrbar bis 3), 30 Edelsteine (6 Arten × 5 Güten, 3→1 verschmelzen), 6 Verzauberungen, Affixe neu würfeln, Sperren, Zerlegen (Essenzen, Barren, Edelsteine zurück), 4 legendäre Schmuckstücke und 8 legendäre Klassenwaffen mit Unikat-Effekten. Neue Werte: Durchdringung, Elementarresistenzen (wirken im Kampf).
- Beute geht bei vollem Inventar per Post zu (Ausrüstung, Edelsteine, Wertgegenstände).
- UI: Inventar mit Suche, Filter (Selten+, Edelsteine), Sammel-Zerlegen, Vergleich mit getragenem Teil, Schmiede-Bereich am Gegenstand.
- Server: `apps/server/src/forge.ts`, Test `tests/expansion.ts`. Alte Spielstände bleiben gültig (neue `ItemInst`-Felder sind optional).

### Pakete 2, 4, 5, 6, 9, 12 (Teilumfang) – umgesetzt
- Kampf: Auto-Farm wählt Ziele nach Nähe, Seltenheit/Elite und laufendem Kampf; Fertigkeitswahl bewertet Heilbedarf, Schwächen/Resistenzen, Flächenziele, laufende DoTs und angekündigte Angriffe (Betäubung). Manuelle Fertigkeiten haben 1,5 s Vorrang (`Player.manualAt`). Neu: Durchdringung und Elementarresistenz (Affixe, Edelsteine, Verzauberungen, Unikat-Effekte), 8 legendäre Klassenwaffen.
- Quests: Kopfgelder (täglich/wöchentlich) für alle neuen Gegnerarten (überall erfüllbar), Story-Kette „Gerüchte über Fenrir … Aegis und Nyx“ (`k_legend`, 6 Schritte, Stufen 20–90).
- Endgame (Stufe 100, Levelgrenze bleibt): Endlosturm (Wellen mit wachsender Härte, Beute je Welle, alle 10 Wellen Ausrüstung der höchsten Stufe) und Bossansturm (alle Bosse/Legenden nacheinander, legendäre Klassenwaffen ab Sieg 4). Server `endless.ts`, Panel „Endgame“ im Menü.
- Pets/Reittiere: 8 neue Pet-Arten (inkl. Eier-Drops je Gegnerfamilie), 5 neue Reittiere (31–120 km/h, drei davon fliegend).
- Gilde: Forschung „Handel“ (+2 % Gold je Stufe) und „Spurensuche“ (+2 % Beutechance je Stufe) im Gildenfenster.
- Langzeit: 18 neue Erfolge/Titel (Bestiarium I–III, Seltene/Legendäre, Regionale, Turm-Wellen, Bossansturm, Zusatzpunkte, Verbesserung, Pet-Arten).

### Offen / ehrlich begrenzt
- Nicht umgesetzt: neue Dungeon-Layouts mit Rätseln, neue Klassen-Story-Zweige mit Dialogbäumen, Berufs-/Rezepterweiterungen, Immobilien-Datenquellen und Möbel, Gildenterritorien-Erweiterung, Kartenstile/3D-Materialien/Luftbilder/Routing-Abdeckung, zusätzliche Mobil-Layouts. Bestehende Funktionen wurden unverändert erhalten; Routing (PR #22) unberührt.
- Balance der neuen Gegner/Belohnungen beruht auf der zentralen Modellkurve, nicht auf Spielerdaten. Keine Geräteabnahme (iOS/Android).

## Sitzung 7 (Phase 4)
Umgesetzt:
- Berufe/Wirtschaft: Spezialisierungen ab Stufe 25 (14 Pfade in 7 Handwerksberufen, Wechsel 25.000 Gold): doppelte Ausbeute, Materialersparnis, schnellere Herstellung, bessere Seltenheit. Seltene Materialien (Sternensplitter/Mondblüte/Urwurzel) aus Sammelknoten (Stufe ≥ 2) und seltenen Gegnern; Meisterfertigung (Schalter im Berufsfenster) garantiert Seltenheit „Episch“ bzw. doppelte Ausbeute. Juwelierrezepte (Edelsteine Güte 1–3). Server: `H.profSpec`, `handlers.ts`.
- Immobilien: Eigentümer-Aufwertung Stufe 1–5 (+20 Lagerplätze je Truhe, +15 % Wohnkomfort je Stufe, Gold-Senke), zwölf neue Möbel (Lager, Gärten, Dekoration). Mietfunktionen waren bereits vollständig (Angebot, Miete, Verlängerung, Ende).
- Dungeons: Runenschloss-Rätsel in jeder Fallenkammer (3 Runen, 6 Versuche, Rückmeldung „richtig/falsche Stelle“, Belohnung bzw. Fallenschaden), Test in `tests/dungeon-run.ts`.
- Klassengeschichten: je Klasse verzweigte Kette (Entscheidung Stufe 35, Pfad A/B Stufe 50, Finale Stufe 70; 40 Quests).
- Pets: schillernde Variante (4 %; 20 %/50 % bei einem/zwei schillernden Eltern; +25 % Werte, eigene Farbe), zwei Erfolge.
- Gilden: vier weitere Eroberungspunkte (insgesamt 9; Gebietsbonus bis +15 % wie bisher).
- Mobil: Touch-Ziele ≥ 44 px, kein iOS-Zoom bei Eingaben, Scroll-Verhalten.
Blockiert / offen:
- Luftbilder: weitere freie Quellen (Brandenburg, Berlin, Hamburg, Bayern) konnten aus dieser Umgebung nicht verifiziert werden (Abfragen der Capabilities lieferten 404 bzw. wurden blockiert). Es wurde keine unverifizierte Quelle ergänzt.
- Routing außerhalb des gebündelten Fußwegnetzes braucht weiterhin einen eigenen Valhalla-Dienst (`VALHALLA_URL`); kein kostenloser öffentlicher Dienst ist für den Dauerbetrieb zulässig. Luftlinien-Fallback (PR #22) unverändert.
- Nicht umgesetzt: 3D-Gebäudematerialien/Marker-Performance (ohne visuelle Abnahme nicht verantwortbar), neue Dungeon-Karten mit eigener Optik, Immobilien-Datenquellen außerhalb Braunschweigs, Geräteabnahme iOS/Android.

## Sitzung 8 (Rest von Phase 4)
Umgesetzt:
- Release/APK: Ursache der fehlenden APK ist der nicht eingerichtete dauerhafte Signierschlüssel (Secrets `NAM_ANDROID_KEYSTORE_B64`, `NAM_ANDROID_KEYSTORE_PASSWORD`, Variable `NAM_ANDROID_CERT_SHA256`; die dauerhaft signierte APK wird bewusst nur mit Schlüssel gebaut). Neu: ohne Schlüssel baut `release.yml` zusätzlich eine **Test-APK** (`…-test-debug.apk`, Debug-Signatur des Runners, `continue-on-error`) – kein Update über frühere Installationen, Solo-Spielstand vorher exportieren. Keine Schlüssel im Repository. Einrichtung: `apps/android/README.md`.
- Dungeons: zwei neue Dungeons – Wurzelhöhle (Stufe 8–22, Gift, Boss Wurzelkönig Thorn, Schwäche Feuer) und Kristallgrotte (Stufe 50–66, Frost und Entladungen, Boss Kristallkönigin Prisma, Schwäche Schatten) – mit eigenen Kammern, Umweltgefahren (`RoomDef.hazard`: alle 2 s Schaden, Elementarresistenz mindert, Frost verlangsamt, Anzeige in der Kammerleiste), Runenschloss, Wächter und exklusiver Beute (Ringe, Amulette, Klassenwaffen). Die Eingänge erscheinen automatisch als regionale Dungeoneingänge auf der Karte.
- Pets: Erbgene (Angriff/Leben/Tempo, 0,85–1,30; Mittel der Eltern, 8 % Durchbruch), Anzeige in der Liste; Aspekte nach der letzten Entwicklung (Wildheit, Wächter, Windläufer; einmalig 20.000 Gold).
- Karte: Marker-Clustering mit Rasterindex (O(n) statt O(n²), Ergebnis unverändert); Repaint-Takt der 3D-Ebene pausiert bei verdecktem Tab. 3D-Gebäude: größere Fassaden- und Dachpaletten, regionale Bauweise (Klinker im Norden, Putz im Süden).
- Routing: kostenloser OSRM-kompatibler Ausweichdienst (Standard FOSSGIS `routing.openstreetmap.de`, `OSRM_URL`, leer = aus; Drosselung 1,2 s, Zwischenspeicher). Reihenfolge: Valhalla → gebündeltes Gehwegenetz → OSRM → Luftlinien-Fallback (PR #22 unverändert).
- Mobil: Startmenü im Querformat (≤ 480 px Höhe) in zwei Spalten, „Verlassen“ wieder erreichbar (mit Chromium bei 360×640, 640×360, 390×844, 844×390 geprüft; Registrierung ohne Überlauf).
Blockiert / offen:
- Luftbilder: Kandidaten Brandenburg, Berlin, Hamburg stehen in `scripts/check-aerial-sources.py`; aus der Sandbox sind die Dienste nicht erreichbar. Übernahme in `AERIAL_SOURCES` erst nach grünem Probelauf (Workflow „OSM-Katalog …“ mit `aerial_probe`).
- Bundesweite Immobilien: Online-Server lädt Gebäude regional nach (Overpass, ODbL). Der Solo-/Offline-Katalog bleibt auf Braunschweig begrenzt; Overpass ist aus der Sandbox nicht erreichbar, ein weiterer Offline-Katalog wäre ein eigener CI-Importlauf (Geofabrik-Extrakte), nicht hier prüfbar.
- OSRM-Ausweichdienst gilt nur für den Online-Server; im Solo-Browser fehlen CORS-Zusagen, dort bleibt Luftlinie.
- Nicht geprüft: Geräteabnahme iOS/Android, Darstellung der neuen Dungeons auf Geräten, Grafik der 3D-Gebäude (nur Unit-Tests).

## Sitzung 9 (Phase 5: Cloud-Konten und Abschluss)
Umgesetzt:
- **Cloud-Konten (Supabase Free Tier, ohne eigenen Server):** Registrierung mit E-Mail-Verifizierung, Anmeldung, Abmeldung, Passwort-Reset (Link → neues Passwort im Spiel), dauerhafte Sitzung mit automatischer Token-Erneuerung (`apps/web/src/cloud/*`, Menü „☁ Cloud-Konto“ im Titel und in der Charakterauswahl). Abgleich je Charakter (alle Spieldaten: Inventar, Ausrüstung, Quests, Pets, Reittiere, Berufe, Erfolge, Gold, Haus/Immobilie) mit Versionsnummer, SHA-256-Prüfsumme, Konflikterkennung (kein stilles Überschreiben; Wahl „Diesen Stand behalten“/„Cloud-Stand laden“), Duplikatschutz, Offline-Betrieb mit Nachholen (60-s-Takt, `online`, App verborgen, Backoff). Import bestehender lokaler Spielstände: lokal anmelden → Cloud-Konto verbinden → alle Charaktere werden hochgeladen, lokal bleibt alles erhalten. Neues Gerät: lokales Konto wird automatisch angelegt, Charaktere kommen aus der Cloud. Gast-Modus unverändert.
- **Server-/Kern-Prüfung:** `cloudExport`/`cloudImport` (`apps/server/src/cloud.ts`) validieren jeden Cloud-Stand mit denselben Regeln wie Sicherungsdateien, schützen Namen, Plätze und Immobilien-Zuordnung und lehnen neuere Schemaversionen ab.
- **Datenbank:** `database/supabase/migrations/20261203000000_cloud_saves.sql` (RLS auf allen Tabellen, Schreiben nur über `cloud_push_character` mit Versionsprüfung, 12 Charaktere/1 MB-Limit, `cloud_profiles` für späteren Mehrspieler – ohne Hosting). Konfiguration: `docs/CLOUD_SETUP.md`; Der Client lehnt `service_role`-Schlüssel und http-Adressen ab; Build-Variablen `NAM_SUPABASE_URL`/`NAM_SUPABASE_ANON_KEY` (öffentlich).
- Tests: `apps/web/tests/cloud.ts` (11 Prüfungen gegen eine Fake-Supabase mit denselben Versionsregeln plus echtem Import/Export).
- **Geografie:** Solo lädt Immobilien regional nach (Overpass, ODbL) mit IndexedDB-Cache (80 Regionen, 7 Tage) – damit auch außerhalb Braunschweigs. Vier weitere geprüfte Luftbildquellen: Bayern (DOP40, CC BY 4.0), Schleswig-Holstein (CC BY 4.0), Mecklenburg-Vorpommern, Brandenburg/Berlin (dl-de/by-2-0); jeweils CORS für die Pages-Herkunft, 256×256-PNG und Transparenz außerhalb der Abdeckung geprüft.
- **Routing:** Der kostenlose OSRM-Ausweichdienst (FOSSGIS, CORS `*`) läuft jetzt auch im Solo-Browser; 1 Aufruf/1,2 s, höchstens 90/Stunde, Zwischenspeicher; Geschwindigkeiten (Gehen/Laufen/Reittier/Fahrzeug), Pause/Fortsetzen/Abbruch und der Luftlinien-Fallback bleiben unverändert.
- **Mobil (Chromium-Emulation, iPhone-/Android-User-Agent, Touch):** Registrierung → Charaktererstellung → Spielstart → Inventar/Helden/Quests/Mehr in 390×844 und 800×360 ohne Überlauf; Behoben: Fenster überdeckten die Navigationsleiste (Tabs blockiert), Suchfeld ohne Stil, Startmenü im Querformat. **Kein WebKit und keine echten Geräte verfügbar – keine Geräteabnahme.**
- **APK:** Dauerhafte Signierung war bereits implementiert; neu `apps/android/create-keystore.sh` (lokale Schlüsselerzeugung mit Ausgabe der drei GitHub-Werte), Prüfung auf unvollständige Konfiguration im Workflow, Dokumentation der Upgrade-Kompatibilität; die Test-APK (Debug-Signatur) bleibt als Ausweichlösung.
Offen / extern:
- Supabase-Projekt anlegen und `NAM_SUPABASE_URL`/`NAM_SUPABASE_ANON_KEY` setzen (Schritte in `docs/CLOUD_SETUP.md`); ohne Zugang ist die Cloud-Anmeldung deaktiviert und es erscheint eine Eingabemaske für die öffentlichen Werte.
- Signierschlüssel erzeugen und die drei GitHub-Werte setzen (`apps/android/README.md`), danach Release neu starten.
- E-Mail-Links (Bestätigung/Passwort-Reset) öffnen im Browser auf der Pages-Adresse; in der Android-App muss der Reset im Browser abgeschlossen werden. Löschen eines Charakters wirkt nur lokal (Cloud-Kopie bleibt, löschbar im Cloud-Menü).
- Weiterhin: Geräteabnahme iOS/Android, ALKIS/Gebäudezugang, Hamburg/Berlin/Bremen/Baden-Württemberg-Luftbilder (Endpunkte nicht verifiziert), Mehrspieler-Hosting (zurückgestellt).
