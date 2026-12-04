# Development Queue

## Supabase-Spielkonten

- Anmeldung, Registrierung und Passwortwiederherstellung führen in die zentrale Charakterauswahl. Der autoritative Spielserver speichert Spielfortschritt in einer eigenen Supabase-Datenbankstruktur. Alte Browser-Spielstände und manuelle Abgleichpfade entfallen.
- Pages prüft die veröffentlichte Build-ID vor dem Start der Anmeldung. Der Service Worker lädt Navigation und Versionsdaten aus dem Netz. Die APK verwendet ihr gebündeltes Web-Paket. [Kontokonfiguration](CLOUD_SETUP.md)

## Veröffentlichung und nächste Integrationen
- [implementiert] World Expansion: gemeinsame Immobilienfilter für Liste und Karte, geografische Vermietung mit dauerhaftem Vertrag, virtuelle Baugrundstücke im Braunschweig-Offline-Katalog und regionale Kampfbegegnungen.
- [teilweise] Mobiler Karten- und Update-Smoke-Test. Geräteabnahme in iOS Safari, WhatsApp und auf Android steht aus. Sachsen und das Lizenzprodukt ALKIS-WFS bleiben offene Datenquellen.
- [implementiert] WASD und Touch-Joystick für den virtuellen Modus, dichter verteilte Standardgegner, kompakte Kartensteuerung mit GPS-Schalter und Sentinel-2 mit Straßenkarten-Ersatz.
- [lokal geprüft] P0: Kampfbelohnung, Levelaufstieg, Logout und Reconnect mit JSON und PostgreSQL 16 + PostGIS. Browser-Solo: Service Worker und IndexedDB-Reconnect in Chromium.
- [erledigt] PR #1 ist in `main` gemergt. GitHub Pages ist eingerichtet.
- [implementiert/geprüft] P1: eigenständige Teleportportale mit Distanz-, Modus- und Freischaltungsprüfung sowie virtuelles Routing mit serverseitiger Reisezeit.
- [implementiert] Smartphone-Paket mit acht dauerhaft gespeicherten Kartenstilen, GPS-Handshake, serverseitigem Touch-Joystick, regionalen Spawns, Questkarten-Tracking, Solo-Backup und überarbeitetem Audio.
- [implementiert] P1: persistente OSM-Regionen in PostgreSQL/PostGIS und eine tägliche geografische Erkundungsquest.
- [implementiert] Getrennte Kartentypen und Styles mit Vorschauen, gemeinsamer Bedienung und Migration bisheriger Einstellungen.
- [implementiert] Valhalla-Routing mit erzwungener Neuberechnung, persistenter Reise und separater kurzer Luftlinienoption. Docker-Setup und Prüfung mit OSM-Straßendaten eingerichtet. Das gebündelte OSM-Netz unterstützt Fußreisen im Raum Braunschweig. Globales Routing und motorisierte Modi benötigen einen öffentlichen Valhalla-Endpunkt.
- [teilweise] Echte OSM-Gebäude aus Innenstadt, Weststadt, Heidberg und Östlichem Ringgebiet sind als Braunschweig-Katalog mit Herkunfts- und Abdeckungsprüfung gebündelt. Online ist regionaler OSM-Nachimport für Wohn- und Gewerbegebäude eingerichtet. Kauf, Rückverkauf, Einrichtung und persönliche Schnellreise nutzen persistente Eigentumsnachweise. Einzelne Wohnungen und Gewerbegebäude sind im Katalog. Der Online-Import unterstützt virtuelle Baugrundstücke. Geografische Vermietung, ein gebündelter Grundstücksbestand und ALKIS stehen aus.
- [implementiert] P1: geografische Feldnotizen, Patrouillen und Sammelaufträge sowie regionale Ätherstürme. Gilden können im Kolosseum und an der Moorwacht Gebiete halten und im gegenseitigen Gildenkrieg erobern.
- [implementiert] P1: gemeinsame Dungeon-Instanzen an den drei vorhandenen Eingängen mit getrennten Kämpfen und täglichen Bossbelohnungen.

1. [teilweise] Release-Signierung prüft den festen Zertifikatsfingerabdruck. Betreiber muss Key und Fingerabdruck in GitHub hinterlegen; erster Release und physisches Update bleiben zu prüfen.
2. [geprüft] PostgreSQL 16/PostGIS, Migrationen, Speicherung und OSM-Cache. Compose-Start und erneute Anmeldung mit isolierter Auth-Fixture geprüft.
3. [teilweise] Balance-Pass (Mob-Schaden/Elite/Boss, EXP-Kurve) per Simulation + Spieltest.
4. [implementiert] WebSocket-Lasttest mit 75 Bot-Clients, Tickzeit und p95-Antwortzeit im CI.
5. [geprüft] Integrationstests für Gildengebiete, Handelsabschluss, Haus-Möbel, Crafting, Pets und Quest-Abgabe.
6. [teilweise] Tutorial (`Game.tsx`, einmalig, überspringbar) und tägliche Anmeldebelohnung mit Serie (`chars.ts: dailyLogin`) umgesetzt. Questtexte vertiefen und mehr Dialoge stehen aus.
7. [teilweise] Online-Adminoberfläche mit Audit, Ankündigungen, Kick sowie dauerhaftem Mute/Ban und Aufhebung. Backup und Restore lokal geprüft. Zeitplan und geschütztes Ziel benötigen Betreiber-Host.
8. [offen] Android-UX: Gesten, Akku-Modus, Landscape-Feintuning; Zielgerät testen.
9. [offen] Handgemachte Endassets (siehe ASSET_LICENSES.md).

## iOS-/Mobilpaket
- [implementiert] Charaktererstellung auf iPhone: ein durchgehender Scrollbereich statt drei verschachtelter Panels, feste Aktionsleiste (sticky), 16-px-Eingabefelder (kein Auto-Zoom), Titel/Anmeldung scrollbar bei kleiner Höhe/Tastatur, dynamische Höhe über `visualViewport` (`viewport.ts`), Fokus-Scroll, Gestenzoom gesperrt, Safe Areas, Touch-Ziele ≥ 44 px, Apple-Touch-Icon/Statusleiste. Geräteabnahme auf echtem iPhone steht aus.
- [Hinweis] Aufgaben für ein „lokales LLM“ sind in Repository, Branches, Commits und Handoff-Dokumenten nicht auffindbar; es wurden keine Anforderungen erfunden. Offene Queue-Punkte wurden stattdessen weiterbearbeitet.

- [implementiert] Erfolge und Titel (`packages/game-data/src/achievements.ts`, `apps/server/src/achievements.ts`, Panel `ui/Achievements.tsx`; Fortschritt aus Charakterzustand abgeleitet, Belohnung einmalig per `achClaim`) und Bestiarium (`ui/Bestiary.tsx`, aus `kills`). Beides unter „Mehr“.

- [implementiert] Streifende Monster: Heimatpunkt + Laufradius 30–80 m (`roamPos` in `packages/shared/src/geo.ts`), Position deterministisch aus Serverzeit; Server nutzt sie für Sicht/Interaktion, Client animiert dieselbe Formel. Bosse und Ereignisgegner bleiben stehen. Kartenmarker für Spawns größer.
- [implementiert] Fahrzeughändler als eigene Karten-NPCs und Marker (Fahrrad, Motorrad, Auto, Reittiere, Schwebebretter, Tierhändler). Fahrzeugtabelle `VEHICLES` (balance.ts), Items `veh_*`/`mount_*` mit Kategorie `use.vehicle`, Reisemodi Fahrrad/Reittier/Fliegen erfordern passendes ausgerüstetes Fahrzeug; Motorrad/Auto bleiben ab Stufe frei nutzbar, gekaufte Fahrzeuge sind schneller.
- [ersetzt] Prozedurale Fassadentexturen für 3D City: MapLibre legt die Textur auf Dach und Wand gleich, daher erschienen Fenster auf Dächern. Stattdessen einfarbige Gebäude nach Höhe. Echte Wandtexturen bräuchten einen eigenen WebGL-Layer (offen). Google-Earth-3D-Kacheln bewusst nicht verwendet (Abrechnung/Lizenz).

- [implementiert] Realistische 3D-Gebäude als Three.js-Custom-Layer (siehe ARCHITECTURE.md, Abschnitt 3D-Gebäude): echte OSM-Grundrisse, Dachformen, Fenster/Türen/Balkone, Material und Höhe aus OSM-Attributen, Bäume/Hecken/Laternen, Sonne und Nacht, Stile, LOD, Grafikstufen Automatisch/Niedrig/Mittel/Hoch. Offen: Geräteabnahme (iOS/Android), Overpass-Anreicherung nur unter Realbedingungen geprüft, Relationen-Gebäude.

## v2-Stand
- [implementiert/geprüft] Geo-System (Server: Spawns, Anti-Cheat, Datenschutz; Client: MapLibre/OSM), PostGIS-Migration (gegen lokales PostgreSQL 16+PostGIS getestet), Solo-Modus im Browser, Pages- und Release-Workflows auf GitHub.
- [offen] Öffentlicher Server (benötigt Render-/Neon-Zugang des Auftraggebers), Weitere Geo-Quests, Gilden-Territorien, weitere Grafikpolitur.

## Map-First (aktuell)
- [implementiert/geprüft] Karte als Hauptansicht, Ereignisleiste (5 Bereiche + Mehr), kompakte Charakteranzeige, eingeklappter Chat, Kampfskills nur im Kampf, Szenenwechsel per Server-Nachricht, NPCs/Werkstätten als Kartenobjekte mit Nähe-Interaktion.
- [offen] Weitere geografische Gilden- und Housing-Objekte, eigenständige Dungeon-Karten, Erprobung auf echtem Android-Gerät.
- [implementiert/geprüft] Kartenstyles: sechs eigenständige Styles, Vorschaubilder aus echter Karte (`docs/map-styles/`), Migration alter IDs. Offen: Geräteabnahme iOS/Android.
- [implementiert] Realistische Fassaden: CC0-Texturatlas (ambientCG) für Putz/Backstein/Beton/Holz/Metall/Dachziegel/Schiefer, lineare Beleuchtung mit Filmic-Tonemapping, Hemisphärenlicht, AO, Fresnel/Glanz nach Rauheit, Mondlicht (keine schwarzen Fassaden), Fensterlicht nur nachts, Baujahr-/OSM-abhängige Materialien und Farbvarianz. Kartenstile färben nur noch Vegetation/Laternen, nicht Gebäudematerial. Offen: Normal-Maps, Gauben, echte Schattenkarten.

- Dynamische Gegnerstufen (schwach −3..−1, normal ±2, stark +3..+5, Elite +5..+10, 1–100) statt Zonen-Stufensperren; Gefahrenzonen-Karte entfernt. Skalierung: `packages/shared/src/balance.ts` (`scaledMobLevel`/`scaleMobStats`), Anwendung in `apps/server/src/geo.ts`.

- Gegnerskalierung serverweit ortsunabhängig (Normal ±2, stark +3..5, Elite +5..10; ≥5 Gegner in 150 m; Zonen-/Ortsstufen entfernt), identisch für GPS/virtuell; Test `tests/enemy-scaling.ts`.
- Astra: Schwache Gegner, Äthersturm-Skalierung und gespeicherte Begegnungssperren umgesetzt. Geländealternativen und Geräteabnahme offen.
- Astra (Paket Mobil/Altspielstand): Startbildschirm-Logo passt auf 320–430 px; Altspielstand mit Lv20–40-Begegnungen bei Lv3 begrenzt (Test `enemy-scaling.ts`). Offen: P1–P3, Geräteabnahme, Gebäudezugang, reales GPS.
- Astra (Sitzung 2): PR #14 integriert; Kernschleifen-Test; angekündigte Boss-Angriffe; Querformat-Seitenleiste ohne Überdeckung durch Chat.
- Gameplay-Ausbau (Sitzung 3): Quests (Wochen-/Wiederhol-/Kopfgeld-/Kettenquests, Klassenketten), Dungeon-Läufe (Räume, Fallen, Schatz, Rast, Boss, 3 Schwierigkeiten, exklusive Beute), Ausrüstungsverbesserung +1..+10, Rezeptentdeckung, Fertigkeitsränge, Passive/Setboni, Pet-Eigenschaften/-Fähigkeiten/-Fokustraining, Heim-Werkstätten/Wohnkomfort, Gildenaufträge/-Hauptquartier/-Einkommen, Fundorte und Plünderlager. Tests: `crafting.ts`, `dungeon-run.ts`.
- Phase 2: Dungeon-Kammern mit Bewegungsgrenzen, Interaktionsreichweiten und Neonkrater-Eingang umgesetzt. Browserabnahme offen.
- Phase 2: Weitere Dialogketten, differenzierte Klassenpfade, Gildenräume und Weltereignisse bleiben ausbaufähig.
- Phase 3: Weiterer Ausbau von räumlichen Dungeon-Abzweigungen und Messung der Kampf- und Wirtschaftsprogression offen.

## Sitzung 6 – Stand
Erledigt: Monster-Vielfalt/Legendäre/Regionale, Schmiede (Affixe, Sockel, Edelsteine, Verzauberung, Zerlegen), Überlaufpost, Auto-Farm-Logik, Endlosturm/Bossansturm, neue Pets/Reittiere, Gildenforschung, Erfolge, Legenden-Questkette.
Phase 4+5 erledigt (Sitzung 7–9): inkl. Cloud-Konten (Supabase), Solo-Immobilien regional, 4 weitere Luftbildquellen, OSRM im Solo-Browser, Mobil-Fixes, Schlüssel-Skript. Offen: Supabase-Projekt+Variablen, Signierschlüssel, Geräteabnahme, ALKIS/Gebäudezugang.

## Systemaudit nach Kartenkorrektur

- [implementiert] Nur Supabase-Sitzungen im Spielprotokoll. Lokale Anmeldung und Dateispielstände sind aus dem Produktionspfad entfernt. Tests verwenden isolierte Sitzungs- und Speicher-Fixtures. Bestehende Cloud-Daten wurden ausschließlich lesend geprüft.
- [implementiert] Duellanfrage, Annahme und Auflösung beim Abmelden im Test. Handel prüft einen fehlgeschlagenen Schreibvorgang, unveränderte Bestände bis zur Bestätigung und einen atomaren Wiederholungsversuch.
- [implementiert] CI-Messung mit 75 angemeldeten WebSocket-Clients. PostgreSQL-/PostGIS-Tests prüfen Migrationen, Fortschritt, Wiederanmeldung und den OSM-Cache.
- [Prüfung automatisiert] GitHub Actions prüft OpenFreeMap, OSM, Sentinel-2, OSRM und Overpass ohne den Cloud-Proxy. Valhalla prüft Fuß- und Autorouten aus einem kleinen Braunschweig-OSM-Extrakt aus Overpass, der OSM-API oder Geofabrik.
- [Geräteabnahme offen] Native Android-APK, iOS Safari/PWA, Windows-Installation und Audioausgabe auf den Zielgeräten. Audio-Freigabe nach Nutzeraktion, Signal und Stummschaltung sind in Chromium geprüft. Der installierte Service Worker und das Update über zwei Builds sind automatisiert in Chromium geprüft.
- [Live-Kontoabnahme offen] Bestätigungsmail und Passwort-Reset mit separat kontrollierbarem Postfach. Danach denselben Spielstand über zwei unabhängige Gerätesitzungen prüfen.

## Produktionshärtung

- Overpass-Pool für OSM-Punkte, Immobilien und 3D-Tags mit zeitweiser Sperre ausgefallener Anbieter und begrenzten Caches. Gebündelte Kataloge und Vektorkacheln stehen bei Ausfällen weiter zur Verfügung.
- Sentinel-2 bleibt unter regionalen Luftbildern verfügbar. WebView blendet den bestätigten CORS-Fehler des Schleswig-Holstein-Dienstes aus.
- Verschlüsselter Backup-Workflow bereit. Aktivierung benötigt die Nur-Lese-Verbindung und den öffentlichen age-Empfänger des Betreibers.
- Android-Schlüsselerstellung ohne Ausgabe privater Daten. Das Produktionszertifikat wird über die bestehenden GitHub-Secrets hinterlegt.

## Gameplayphase · Relaisexpeditionen

- [implementiert] Wurzelhöhle, Neonkrater und Kristallgrotte erhalten einen räumlich getrennten Expeditionszugang nach der Falle. Die Gruppe entscheidet am Zugang gemeinsam über ihre laufende Instanz. Drei alternative Kammern verbinden eigene Gegneraufstellungen und Umweltgefahren mit dem jeweiligen bisherigen Finale.
- [implementiert] Fünf Aufträge verbinden die Karten-NPCs und Dungeon-Eingänge von Stufe 8 bis 50. Ein Bossabschluss über den Seitenpfad zählt für Quest und persönliches Tagesmaterial. Drei Schmiederezepte und ein Zuchtrezept verarbeiten die handelbaren Funde zu Ringen und einem neuen Begleiter.
- [offen] Weitere Abzweige in Dämonenkluft, Himmelsturm und Void-Herz und eigenständige Gebietslayouts. Weitere regional verankerte Handlungszweige, stärker differenzierte Klassenaufgaben, geografische Gilden- und Wohnobjekte sowie zusätzliche Gildenräume und Weltereignisse bleiben Ausbauziele.
- [offen] Übergreifende Kampf- und Wirtschaftsprogression mit Spieltests über mehrere Stufenbereiche abgleichen. Ausbau von Dialogen und prozeduraler Szeneninszenierung bleibt offen.

## Gameplayphase · Aufstieg der Wachten

- [implementiert] Elf Feldakten von Stufe 1 bis 100. Gegner-Mindeststufen begrenzen Fortschritt durch überstufiges Farmen. Die letzte Akte zahlt Prestige-EXP aus.
- [implementiert] Alle acht Klassen erhalten eine Meisterprüfung je bestehendem Erzählzweig und je eine neue PvE-Fertigkeit für die Angriffs- und Schutzspezialisierung. Bestehende Pfade, Vorlagen und Questfortschritte bleiben gültig.
- [implementiert] Drei Fraktionen mit Kartenbotschaftern, je vier Rufstufen, einmaligen Abzeichen und einem wiederkehrenden Wochenauftrag.
- [implementiert] Drei zusätzliche Expeditionsabzweige und sechs Aufstieg-Bossvarianten mit einer Schlussphase. Tägliche Siegel, neue Expeditionsteile und drei herstellbare Ausrüstungssets richten sich an Stufe 40, 70 und 90.
- [implementiert] Hauptquartier bis Stufe 8, zwei zusätzliche Werkstatt-Etagen, drei PvP-Gebiete, Expeditions-Gildenauftrag und private vierte Etage ab Stufe 60. Neue herstellbare Möbel nutzen das vorhandene Platzierungssystem.
- [implementiert] Abgestufte Feldbelohnungen, weniger Gold und Begleiter-EXP aus stark unterstufigen Kämpfen, Aufstiegsobergrenzen, Gesellenbonus ab Berufsstufe 25 und zusätzliche PvE-Setboni. Langzeitbalance bleibt im laufenden Spiel zu beobachten.

## Regressionsprüfung nach Kontomigration

- [behoben] Ein kurzer Ausfall von Supabase Auth/Sitzungsdatenbank (5xx, 429, Netzwerk) trennte alle Spieler im 15-s-Sitzungscheck. `createSessionVerifier` unterscheidet jetzt „unbekannt“ (`AuthUnavailableError`) von „widerrufen“; ein abgelaufenes Token erhält 5 Minuten Gnadenfrist bis zur Client-Erneuerung (Hintergrund-Tabs). Test: `tests/accounts.ts`.
- [behoben] `__proto__` als ID ließ `craft` und `geoQuestSurvey` abstürzen (Prototyp-Treffer in `RECIPES`/`QUESTS`). Alle Datentabellen in `game-data` sind prototypfrei. Test: `tests/handler-fuzz.ts` (alle Handler, fehlerhafte Eingaben).
- [behoben] Verbindungsabbruch in Charakterauswahl/-erstellung warf auf den Anmeldebildschirm; Kaltstart des Spielservers beendete den Start sofort. Jetzt Wiederverbindung mit Wiederholungen; Reconnect im Spiel wartet bis ~70 s (halboffene Sockets am Server werden erst nach ≤40 s verworfen).
- [implementiert] Browser-Ablauftest `apps/web/tests/game-flow.mjs` (Anmeldung per Supabase-Stub, Charakter, Karte, alle Menüs, Skriptfehler) in `npm run test:browser`.
- [behoben] Gegnerstufe im Kampf: Zielrahmen und Zustandsnachricht nutzten die Basisstufe der Art statt der skalierten Stufe. `MobView.lvl` kommt jetzt vom Server (`mob.lvl`). Der Server merkt sich die zuletzt gesendeten Kartenstufen je Spieler; ein Levelaufstieg zwischen Kartenupdate und Klick ändert die angeklickte Begegnung nicht. Bestiarium nennt „Basisstufe“. Test: `tests/mob-level-sync.ts` (normal/schwach/elite, mehrere Spielerstufen, Kartenstufe = Kampfstufe = Kampfwerte = Zustandsnachricht).

## Benutzername-Konten
- [implementiert] Konten nur mit Benutzername und Passwort (min. 6 Zeichen, keine Komplexitätsregeln, keine E-Mail). Registrierung/Anmeldung/Wiederherstellung über `POST /api/account/*` im Spielserver (`accounts.ts`); Supabase Auth bleibt Sitzungs- und Token-Dienst (dauerhafte Sitzung mit automatischer Erneuerung). Wiederherstellungscodes statt E-Mail (einmalig, gehasht, Sitzungswiderruf bei Zurücksetzen). Bestehende Konten werden einmalig mit gleicher Konto-ID übernommen. Tests: `username-accounts.ts` (PostgreSQL), `account-recovery.mjs`, `game-flow.mjs`.
- [offen] E-Mail-Bestätigung im Supabase-Projekt kann deaktiviert bleiben; öffentliche GoTrue-Registrierung bleibt aus Spielsicht wirkungslos (kein Spielzugang) und kann im Dashboard abgeschaltet werden.

## Sitzungen und Gegnerstufe (Nachbesserung)
- [behoben] Gegnerstufe im Kampf: PR #29 korrigierte nur den Zielrahmen; das Namensschild in `GameCanvas.tsx` nutzte weiter die Basisstufe der Art (z. B. Lv 46 statt skalierter Lv 3). Alle Kampfanzeigen verwenden jetzt `mob.lvl` vom Server (`mobLevel()`); `canvas[data-mob-levels]` macht die gezeichnete Stufe prüfbar. Browsertest `game-flow.mjs` löst eine echte Begegnung über die laufende Verbindung aus und vergleicht Karte, Zielrahmen und Namensschild.
- [behoben] „Zuerst Charakter abmelden“ / „Charakter ist bereits online“: `enter` ist jetzt idempotent (verlorene Antwort), wechselt den Charakter auf derselben Verbindung nach Speicherung selbst und ersetzt eine bestehende Sitzung desselben Kontos (anderes Gerät/Tab/halbtotes Socket) nach Speicherung; das alte Gerät erhält `replaced` und wird getrennt, der Client wartet in der Charakterauswahl statt automatisch zurückzuholen. Test: `tests/session-replace.ts`.

## Phase 1 (Roadmap) – Technische Stabilität & Performance
- [fertig] Adaptive Grafik (FPS/Akku), Karten-Pixeldichte ≤ 2, GPS-Filter (Drift/Ausreißer/adaptive Rate/Hintergrundpause), serverseitige genauigkeitsabhängige Toleranz, Liveness-Ping + sofortige Wiederverbindung, Protokollversion beim `resume`, Routenvorschau entprellt mit klarer „geschätzt“-Kennzeichnung. Tests: `apps/web/tests/perf-gps.ts`, `apps/server/tests/phase1-stability.ts`.
- [offen] Messung auf Zielgeräten (FPS, Speicher, Akku pro Stunde), Android/iOS-Abnahme von Hintergrund-/Netzwechsel und GPS-Verhalten.

## Phase 2 (Roadmap) – Grafik & visuelle Identität
- [fertig] Lizenzierte Glyphen (game-icons.net, CC BY 3.0) + Rajdhani (OFL) mit Lizenzdokumentation; Arcane-Tactical-Kartenstil; Marker im Kartenraum; HUD-/Typografie-Politur; Loot-Effekt. Tests: `apps/web/tests/assets.ts`, `map.ts`, `map-browser.mjs` (24 Typ/Stil-Kombinationen).
- [fertig] Figuren, Monster, Bosse, Pets, NPCs: glatter prozeduraler Renderer (Pixel-Sprite-Atlas entfernt); Test in `game-flow.mjs` (27 Monsterarten, 8 Klassen, Pets, NPCs zeichnen, glatte Kanten, kein Atlas-Request). Keine Pixel-Grafik mehr in künftigen Paketen.
- [offen] Echte Frame-Animationen (Laufzyklen) mit Zeichnerarbeit; Messung (FPS/Speicher/Akku) auf Zielgeräten; Reittier-Sprites (Reittiere nutzen noch die prozeduralen Renderer).

## Phase 3 (Roadmap) – Audio & Atmosphäre
- [fertig] Neue Audio-Engine (`apps/web/src/audio.ts`), CC0-Assets (`scripts/build-audio.py`), HUD-Stummschalter, 5 Lautstärkeregler, dynamische Musik/Umgebung, Mobile-Lebenszyklus, Cache; Test `apps/web/tests/audio.ts`.
- [offen] Geräteabnahme (Android/iOS-Unterbrechungen, Akku), eigene Musik/Sprachausgabe, Wetter-Donner, Pet-Begleiter-Laute im Kampf.

## Phase 4 (Roadmap) – Onboarding & Early Game
- [fertig] Starterlager + Einführungsquests t1–t4 + geführte Karten + serverseitige Persistenz + Überspringen/Wiederholen + Zurück-Geste/Akkusparmodus/Vibration. Tests: `apps/server/tests/tutorial.ts`, `apps/web/tests/tutorial.ts`, `perf-gps.ts`, `game-flow.mjs`.
- [offen] Geräteabnahme (Phase 10), Balance der ersten 30 Minuten anhand echter Spieldaten (Phase 5), Weiterführung nach t4 in die Hauptgeschichte außerhalb Aurelias (Phase 6).
- [teilweise] Phase 5: Zielrahmen: Anlaufzeit der Kartenbegegnung (1,5 s ohne Schaden) behebt Erstschlag-Tod; sporadischer Fehler auf `main`-CI weiter in Untersuchung (Diagnoseausgabe im strengen Test). Wiederholungsschleife entfernt. Geräteabnahme aller Phasen auf Phase 10 verschoben.
- [implementiert] Phase 5 Kampf & Klassen: Klassensynergien (`synergyBonus`, Text `SYNERGY_TEXT`), Schwachstellen (+8 % je Schwächung, max. 3), Spezialisierungsboni (Angriff +6 % Schaden, Schutz +10 % Schild/Heilung), Heiliger Zorn (Heiler), Bossschild bei Phasenwechsel (3 % Leben, Bruch betäubt), Unterbrechen macht verwundbar, Ausweichen gibt Konter (Krit/Ausweichen), Elite/Boss wechseln auf schwache Ziele, neue Gegnerfertigkeiten Schwächung/Blutung, Pet-Special markiert (verwundbar) + Krit, Beschwörungs-Begleiter (Wolf markiert, Drache verlangsamt, Phönix brennt, Titan betäubt, +10 % mit Pet), elementfarbene Schadenszahlen skaliert nach Höhe, Krit-Treffereffekt, Schildring; Einführungskarte im Kampf unter dem Zielrahmen. Test `combat-phase5.ts` (Klassenspreizung ≤ 1,35 für Schadensklassen, Unterstützer ≥ 30 %). Offen: Wirtschaftsbalance (Drops/Gold/EXP) und Spielerdaten-Feinschliff.

## Phase 6 (Masterprompt) – Lebendige Welt `[fertig]`
- [fertig] Dreiphasige Weltereignisse (`packages/game-data/src/world-events.ts`, `apps/server/src/world-events.ts`): Natur (Wald/Park), Neon-Anomalie (Stadt), Erwachte Wächter (Denkmäler/Ruinen); deterministischer Zeitplan je Zelle (90-Minuten-Fenster, kein Spielerzustand nötig, auch ländlich), Phase 1 Brut besiegen, Phase 2 Knoten bergen, Phase 3 Koop-Boss (Leben +60 % je weiteren Spieler). Beitragspunkte, Ränge Bronze/Silber/Gold, Belohnung einmalig über `Character.weClaimed`, Persistenz in Sammlung `wevents`, Benachrichtigung bei Nähe (1,8 km), Liste (`weList`/`weClaim`), Panel „Ereignisse“.
- [fertig] Sicherheit: nie auf Wasser/Industrie/Fels; Marker ohne Spieler-IDs; ≤ eine feste Zahl Marker je Abfrage.
- [fertig] Magische Spuren (`traces.ts`): nur Zellmittelpunkte, Verzögerung oder mehrere Beteiligte, begrenzte Anzahl/Lebensdauer; „Spur lesen“ gibt Ätherstaub (30 min Abklingzeit je Spieler).
- [fertig] Himmel (`packages/shared/src/sky.ts`): Tag/Nacht, Wetter (klar/Regen/Sturm/Nebel in 2-h-Blöcken), Strömung (Äther/Wildnis/Eisen/Dämmerung); Nachtwesen, Sturm stärkt Maschinen/Magier, Zusatzertrag und seltene Funde beim Sammeln; Lebenspunkte von Gegnern bleiben an die Kartenstufe gebunden.
- [fertig] Ressourcen: Erschöpfung der Region verlängert die Nachwachszeit (bis ×2), Landgarantie: ≥ 2 Rohstoffpunkte im Umkreis von 220 m (Füllknoten `fn:`), Füllgegner folgen der Strömung.
- Tests: `apps/server/tests/world-events.ts`. [offen] Geräteabnahme (Phase 10).

## Phase 7 (Masterprompt) – Multiplayer, Berufe & Wirtschaft `[fertig]`
- [fertig] Gruppe (`party-play.ts`): Anführer übergeben (`partyLead`), Beutemodus „Fairer Wurf“ (`partyLoot`; seltene Ausrüstung geht gewichtet nach Pech-Serie an genau einen Beteiligten, Auslöser erhält Gold), Gruppenziele (`partyGoal`: Gegner/Ressourcen/Ereignisse, 30 min, Belohnung für alle), geteilter Quest-Kampffortschritt (≤ 500 m oder gleiche Szene), Gruppenskalierung der Instanzen (+45 % Leben je weiteren Spieler, live bei Beitritt/Austritt).
- [fertig] Heiler/Tank/Beschwörer: Heilung, Gruppenschilde und Schadensvermeidung zählen bis 35 % des Gegnerlebens als Beitrag (`supportCredit`); Beschwörer-Schaden zählt für den Besitzer.
- [fertig] Freunde: grobe Aktivität statt Standort (`activity`).
- [fertig] Markt (`market.ts`): Suche mit Filtern/Sortierung/Seiten (`marketSearch`), Preisinfo mit Verkaufsstatistik (`marketInfo`, persistiert in `marketstats`), Teilkäufe, Einstellgebühr 2 % (bei Verkauf zurück, bei Abbruch/Ablauf verfallen), Verkaufsgebühr 5 %, Fernhandel +3 % außerhalb der Handelsplätze, Aufträge mit Menge/Mindestseltenheit/Hinweis und Teilerfüllung, hinterlegte Belohnung. Goldbilanz exakt getestet (Senken = Gebühren).
- [fertig] Berufe: Ereigniskerne → Resonanzfokus → Resonanzprisma → Resonanzrüstung (3 Güten × 3 Themen × 5 Plätze × Platte/Stoff = 90 Teile, Satzbonus ab 3 Teilen, +10/14/18 % Werte), Resonanzaltar (alle Handwerksberufe zuhause), Hain-Schrein (+10 Kräuter), Neon-Resonator, Wächterrelief, Resonanz-Ruheplatz (Pet-Energie), Resonanzfutter für Pets, dritte Spezialisierung „Resonanzmeister“.
- [fertig] Client: neues Marktfenster (`ui/Market.tsx`), Gruppenfenster mit Beute/Ziel/Anführer, Vergleich mit getragener Ausrüstung im Tooltip, Rezeptanforderungen (Berufsstufe/Werkstatt/Ergebnis).
- Tests: `apps/server/tests/phase7.ts`.

## Phase 8 (Masterprompt) – Fraktionen, Gilden & Wohnen `[fertig]`
- [fertig] Regionaler Fraktionseinfluss (`factions-core.ts`, `factions.ts`, `packages/game-data/src/factions.ts`): Zellen von ca. 5 km (Sammlung `finfluence`), Einfluss aus Quests (Ruf), Weltereignissen, Erfolgen, Gildenwochenzielen und Gebietsbesitz; langsames Abklingen (4 %/Tag), weiche Dominanzgrenze, Obergrenze je Region, kein Saisonreset. Herrschaft ab 40 % Anteil und 10 % Vorsprung; ab „Vertrauensperson“ wirkt sie: +5 % EXP, +5 % Gold, −10 % Preise bei dieser Fraktion.
- [fertig] Fraktionsausrüstung (45 Teile, Satzbonus ab 3 Teilen) und Kosmetik (Siegel/Aura/Wappen, Namensfarbe), Rangtitel; Marken (täglich begrenzt) statt Ruf-Sperren: jede Fraktion bleibt unabhängig und vollständig erreichbar (Test: negativer Ruf aus Questentscheidung wird wieder aufgebaut).
- [fertig] Gilden (`guild-core.ts`, `guild-ops.ts`): Rechtematrix je Rang (`guildPerm`), Kassenbuch (40 Buchungen), wöchentliche Gildenziele (6 Arten, Belohnung in die Kasse, Fraktionseinfluss), Verbesserungen (Gewölbe, Leuchtfeuer, Archiv, Banner), Schirmherr (Wechsel wöchentlich).
- [fertig] Gebiete: Einfluss pro Stunde und bei Eroberung, Gebietsherausforderung (zielorientiert: erfülltes Wochenziel + Kassengold, 2-h-Fenster), Fraktionsfenster (geplant: wöchentliches 2-h-Fenster je Gebiet für rivalisierende Schirmherren), bestehender Kriegsweg unverändert.
- [fertig] Wohnen (`packages/game-data/src/housing.ts`): Wohnklassen Wohnung/Haus/Grundstück/Gildenhaus mit Möbel-, Werkbank-, Garten-, Lager-, Etagen- und Pet-Platz-Grenzen; Pet-Einrichtungen erholen Pets (houseRest, offline schneller). Miete/Kauf/Schnellreise nur zu eigenen/gemieteten Immobilien (`geo-property.ts`, unverändert, Tests in `geo-property.ts`); virtuelle Grundstücke, kein realer Zugang nötig.
- [fertig] Client: Fraktionsfenster (`ui/Factions.tsx`), Gildenverwaltung (`ui/GuildOps.tsx`), Gebiets-Herausforderung, Wohnklassen-Anzeige im Haus.
- Tests: `apps/server/tests/phase8.ts`.

## Phase 9 (Masterprompt) – Story, Progression & Endgame `[fertig]`
- [fertig] Kampagne „Zwielichtjahre 2030“ (`packages/game-data/src/campaign.ts`): 10 Kapitel × 4 Aufträge, Stufen 1–100, Urban-Fantasy-Handlung um Risse, Funknetz, Fraktionen und das Void-Herz. Alle Aufträge über Mira (Feldfunk, `miraRadio`), also weltweit ohne Ortsbindung; Ziele sind Gegner, Rohstoffe, Handwerk, Weltereignisse (`event`), Handel (`trade`) und Kapitelfinale mit Boss bzw. Dungeon. Klassentexte (`classText`, 8 Klassen × 4 Rollen) im Dialog (`Dialog.tsx`).
- [fertig] Klassenmeisterschaft (`mastery.ts`, `progress9.ts`): 10 Ränge je Klasse (Titel „Adept der Schatten“ …), Punkte aus Kämpfen, Bossen, Dungeons, Kapiteln, Verträgen; Belohnungen sind Titel, Gold, Trainings-EXP, Attributpunkte – keine zusätzlichen Kampfwerte.
- [fertig] 15 Sammlungen (Bestiarium je Stufenzehner, Bossjäger, Menagerie, Dungeons normal/Aufstieg, Kampagnenchronik) mit einmaliger Belohnung.
- [fertig] Dungeons: Tiefenstufen 1–20 auf „Aufstieg“ (Stufe 100): +10 % Leben/+4,5 % Angriff je Stufe, wöchentlich zwei von sechs Affixen (Glutboden, Eisatem als Umweltgefahr; Sturmgeladen, Splitterbrut, Eisenwille, Druckwelle als Bossfähigkeiten, schwere/Flächenschläge sind telegrafiert und unterbrechbar). Die bestehenden Expeditionspfade bleiben die Dungeon-Abzweige.
- [fertig] Gefährten: Haltungen (ausgewogen/kühn/Wächter/sparsam), Bindung (Kampf und Hausrast, +0,2 % Stärke je Punkt, an Nachwuchs vererbt zu 1/4); Rollen und Zucht aus Phase 5/7 unverändert.
- [fertig] Endgame Stufe 100: Weltenverträge (täglich 5 von 8: Handwerk, Hauswerkstatt, Gilde, Weltereignis, Handel, Dungeon, Jagd, Gefährtenpflege), Zwielichtmarken (nicht handelbar) und Marken-Ladentisch (Wissen, Prisma, Edelstein, Siegel, drei Titel). Keine Premiumwährung, kein Battle Pass, keine Saison, kein Zurücksetzen.
- [fertig] Technik: `progress-hooks.ts` verteilt Ereignisse (Weltereignis, Handel, Handwerk, Gilde, Haus, Dungeon, Kampf, Kapitel) an Kampagne, Meisterschaft und Verträge, ohne Modulzyklen.
- [fertig] Client: `ui/Progress.tsx` („Mehr › Fortschritt“: Kampagne, Meisterschaft, Sammlungen, Verträge/Tiefenstufe/Ladentisch), Pet-Haltung im Pet-Fenster.
- Tests: `apps/server/tests/phase9.ts`.

## Kampflesbarkeit, Belohnungen, lebendige Welt `[fertig]`
- [fertig] Kampf-HUD (`ui/CombatUi.tsx`): dauerhaft sichtbare LP-/Mana-Leiste mit Werten und Prozent, nachlaufender Schaden, Heil-/Treffer-Blitz, Warnung unter 30 % LP (Rand, Text, Puls; `prefers-reduced-motion` beachtet); Spielerleisten grün/blau, Gegnerleiste rot. Layout über `--navh`/Safe-Areas.
- [fertig] Belohnungen (`rewards.ts`): Server bündelt EP (nach Boni), Gold, Beute mit Seltenheit, Berufsfortschritt/-stufen und Stufenaufstiege je Ablauf in einer `reward`-Nachricht; Client zeigt eine selbst ausblendende Übersicht ohne Bestätigung und führt einen scrollbaren Verlauf je Charakter („Mehr › Beuteverlauf“, 150 Einträge, lokal gespeichert).
- [fertig] Ambiente NPCs (`geo-wanderers.ts`, Kartenobjekt `wanderer`): Abenteurer (Siedlung → Jagdgrund → Fundort), fahrende Händler, Stadtwachen, Bürger; zustandslos als Funktion von Zelle und Zeit, nur im Sichtradius, höchstens 14 je Ansicht, Ziele aus echten Karten-Objekten. Gekennzeichnet „NPC · …“, gestrichelter Marker, eigener Filter; keine Spielerwerte, keine Beute/Quest-Auswirkung, nicht interagierbar. Gelegentliche Weltaktivitäts-Hinweise im Systemchat (höchstens alle 90 s). Bestehende Weltereignisse, Spuren, Himmel und streifende Monster bleiben die Anomalien/Begegnungen.
- Tests: `apps/server/tests/living-world.ts`.
