# Implementierungsstatus (ehrlich, Stand Alpha 0.1)


## Supabase-Spielkonten

- Anmeldung, Registrierung und Passwortwiederherstellung führen in die zentrale Charakterauswahl. Der autoritative Spielserver speichert Spielfortschritt in einer eigenen Supabase-Datenbankstruktur. Alte Browser-Spielstände und manuelle Abgleichpfade entfallen.
- Pages prüft die veröffentlichte Build-ID vor dem Start der Anmeldung. Der Service Worker lädt Navigation und Versionsdaten aus dem Netz. Die APK verwendet ihr gebündeltes Web-Paket. [Kontokonfiguration](CLOUD_SETUP.md)

## Systemaudit

- Das Spielprotokoll akzeptiert Supabase-Sitzungen. Dateispeicher und simulierte Sitzungen bleiben als Test-Fixtures verfügbar. Produktive Spielstände liegen weiterhin in `nam_game`.
- Handel speichert beide Figuren gemeinsam, bevor der Server den Abschluss meldet. Der Regressionstest prüft einen Speicherausfall und die erneute Bestätigung. Der Duelltest prüft Annahme und Auflösung beim Abmelden.
- CI misst Tick- und Antwortzeit mit 75 WebSocket-Clients. Chromium prüft den Service-Worker-Wechsel über zwei produktive Builds. Die Live-Workflows prüfen öffentliche Karten- und Routing-Endpunkte von GitHub Actions aus.

- Compose startet mit PostgreSQL/PostGIS und isolierter Auth-Fixture. Ein Dump von `nam_game` wurde mit demselben Testkonto in einer separaten Datenbank wiederhergestellt.

- Öffentliche OSM-Abfragen wechseln bei Fehlern zwischen Overpass-Anbietern. Gebäudetags werden vor der Projektion zwischengespeichert, damit ein Kartenursprungswechsel die Antworten weiterverwenden kann.
- Ein verschlüsselter und zeitlich begrenzter GitHub-Actions-Backup-Pfad und eine lokale Android-Schlüsselerstellung mit geschützten Dateien sind vorbereitet. Der verschlüsselte Dump wurde in einer isolierten Datenbank wiederhergestellt. Chromium prüft den Passwort-Reset einschließlich Link, Speicherung und Abmeldung mit einer Auth-Fixture.

## Aufstieg der Wachten

- Feldakten auf elf Stufen und zwölf Fraktionsaufträge mit drei Wochenaufträgen. Ruf, Abzeichen und Questabschluss werden gemeinsam im Charakter gespeichert.
- Sechzehn Meisterfertigkeiten für die acht Klassen, freigeschaltet durch die fortgesetzten Klassengeschichten. Meisterfertigkeiten und die neuen benannten Setboni gelten im PvE.
- Sechs Dungeons mit vier Schwierigkeitsgraden, sechs Expeditionswegen und Aufstieg-Endgegnern. Aufstieg skaliert Gegner auf Stufe 90–100. Die neue Schlussphase und das tägliche Siegel ergänzen die reguläre Beute. Drei Schmiedesets nutzen Expeditionsfunde.
- Gilden erhalten einen Expeditionsauftrag, zusätzliche Gebiete und Räume. Private Häuser können ab Stufe 60 vier Etagen haben. Balancewerte für Fortschritt, Kampfbeute, Begleiter und Handwerk stehen zentral in `balance.ts`.

## Relaisexpeditionen

- Drei Dungeon-Abzweige mit getrenntem Zugang, eigenen Gegnergruppen und Gift-, Entladungs- oder Frostgefahr. Der Standardweg bleibt verfügbar. In Gruppen gilt der gewählte Pfad für alle.
- Fünf Aufträge mit Kartenverfolgung. Der Bossabschluss schreibt Expeditionsfortschritt und einen persönlichen täglichen Fund, auch wenn am selben Tag bereits die reguläre Bossbelohnung ausgezahlt wurde.
- Drei Ringe aus der Schmiedewerkstatt und ein Relaislicht-Ei aus der Tierzucht. Spieler können die Materialien und Erzeugnisse handeln. Der Regressionstest durchläuft Route, Gruppenkredit, Speicherung, Tageslimit, Ringfertigung und Ei-Nutzung.

## World Expansion
- Braunschweig umfasst 1.617 nach OSM-ID eindeutige Katalogobjekte. Vier davon sind virtuelle Grundstücke auf kartierten Entwicklungsflächen. Nordstadt und Bebelhof ergänzen die vier vorhandenen Referenzgebiete. Kauf, Innenraum und Ausbau nutzen Spielwährung. [Datenlauf](https://github.com/NeoGoku/NewAgeMMO/actions/runs/45770005899)
- Immobilienfilter werden für Karte, Cluster und die Marktansicht gemeinsam verwendet. Bestehende Eigentumsdatensätze behalten ihre IDs. Abgelaufene Mietverträge mit Möbeln oder Lagerinhalt bleiben zur Räumung zugänglich.
- Der Zoom-Knopf zentriert auf der Spielfigur und stellt mindestens Gameplay-Zoom 17,5 wieder her. Geländeabrufe priorisieren die Nähe zur Figur und verwenden maximal sechs parallele Anfragen. NRW und Sachsen-Anhalt ergänzen die hochauflösende Luftbildabdeckung.
- Der Aktualisierungsdienst vergleicht Manifest und Einstiegseite auf dieselbe Build-ID. Installiert wird nach dem Wechsel zur Charakterauswahl oder zur Anmeldeseite, sobald keine Spielanfragen laufen.

## Smartphone-Integration

- GPS verwendet bestätigte Gerätekoordinaten. Ohne GPS-Fix werden keine Berliner Spielobjekte angezeigt. Regionale Zellen erzeugen auch fern der gesetzten Spielorte NPCs, Ressourcen, Monster und Elitegegner.
- Standard-, Satelliten- und 3D-Kartenansicht mit gespeicherter Kamera und Helligkeit. Monster verwenden animierte prozedurale Porträts, Kartenkämpfe zählen für Quests und kehren nach gespeicherter Belohnung zur Karte zurück.
- WASD und der Touch-Joystick teilen Richtungslogik, Fortbewegungswahl und serverseitige Begrenzung. Der GPS-Schalter liegt in der Kartenleiste. Die Kartenhöhe folgt der sichtbaren Browserhöhe.
- Vier Standardgegner pro regionaler Rasterzelle verkürzen Wege. Die 96 nächsten normalen Gegner werden übertragen. Elitegegner und Bosse nutzen ihre eigenen Spawnregeln.
- Virtueller Joystick und Routen teilen sich die serverseitigen Richtwerte 5 km/h beim Gehen, 10 km/h beim Rennen und 20 km/h auf dem Fahrrad. Ausgerüstete Reittiere variieren zwischen 25 und 40 km/h. Joystick-Eingaben laufen bei Unterbrechung ab. Questdetails markieren Geber, Zielgebiet und Abgabe.
- Der Service Worker bietet Updates an der Anmeldeseite und in der Charakterauswahl an. Audio trennt Musik, Umgebung und Effekte.
- Offen bleiben Live-Nachweis aller Kartenquellen, Installation auf einem physischen Android-Gerät sowie Live-Nachweis des externen Overpass-Endpunkts. Für künftige APK-Updates über dieselbe Installation muss dieselbe Signatur verwendet werden.

## Kartenmenü, persistente Reisen und Immobilien

- Kartenansicht direkt oberhalb der Zoomtasten und in den Spieleinstellungen. Typ und Style können unabhängig gewechselt werden. Die alten Einstellungen werden gelesen und in das getrennte Schema übernommen.
- Valhalla liefert Straßengeometrie für Start, Pause, Fortsetzen, Abbruch und Zielwechsel. Online gilt Serverzeit. Neuberechnung erneuert die Vorschau. Die Reiseansicht zeigt Gesamtlänge, Reststrecke und verbleibende Dauer. Bei einem Routingfehler bleibt für Gehen und Rennen eine ausdrücklich ausgewählte, gestrichelt angezeigte Luftlinienreise bis 25 km möglich. Das gebündelte OSM-Gehwegenetz ermöglicht echte Fuß- und Rennrouten im Raum Braunschweig. Valhalla bleibt für weitere Regionen und andere Verkehrsträger vorgesehen. Geocoding steht aus.
- Kartencluster gruppieren nahe Marker auf der aktuellen Projektion. Kategorien, Questmarker und Spieler lassen sich filtern. Die Typ- und Style-Auswahl erhält die Spielkoordinaten und stellt sieben eigenständige Vektorstile bereit.
- Der geografische Immobilienmarkt nutzt reale OSM-Umrisse. Die gebündelte Braunschweig-Referenz deckt Innenstadt, Weststadt, Heidberg und das Östliche Ringgebiet ab. Online lädt der Server Wohn- und Gewerbegebäude bedarfsgerecht. Fläche und Preis verwenden den Grundriss, Geschossfläche und Zimmerzahl sind Schätzungen. Gekaufte Gebäude behalten ihre gespeicherten Attribute und ihren kostenfreien Schnellreisepunkt. Mehrfamilienhäuser können eine simulierte Wohnung mit getrennt geschätzter Wohnfläche anbieten. Online können geeignete OSM-Entwicklungsflächen als virtuelle Baugrundstücke erscheinen und bebaut werden. Geografische Vermietung, ein gebündelter Grundstücksbestand, ALKIS und zusätzliche Eigentumsplätze stehen aus.

## Regionale Inhalte und Online-Moderation

- Die Tagesquest „Die Gegend erkunden“ speichert ein regionales Zielgebiet und zählt die Ankunft serverseitig. Wenn ein öffentlicher OSM-Punkt im Cache liegt, ist das Ziel auch per GPS erreichbar. Generierte Fallback-Ziele zählen ausschließlich im virtuellen Modus.
- Tägliche Feldnotizen verlangen eine bestätigte Beobachtung vor Ort. Regionale Patrouillen zählen gewonnene Kartenkämpfe im zugewiesenen Zielgebiet. Regionale Sammelaufträge zählen Ressourcen aus dem zugewiesenen Zielgebiet. Alle verwenden den bestehenden Quest-Spielstand. Regionale Ätherstürme erzeugen zeitlich begrenzte Elitebegegnungen.
- Gilden können Kolosseum und Moorwacht mit autorisiertem Rang und 30 Sekunden Präsenz einnehmen. Feindliche Übernahme erfordert einen aktiven gegenseitigen Gildenkrieg. Die Besitzwechsel werden gespeichert.
- Die drei geografischen Dungeon-Eingänge bieten eine private Gruppeninstanz mit eigenem Kampfzustand. Bossbelohnungen sind pro Figur und Boss einmal täglich verfügbar. Laufende Instanzen enden, wenn sie leer sind. Verdienter Fortschritt bleibt gespeichert.
- Migration 004 hält verifizierte öffentliche OSM-Punkte de-dupliziert mit Ablaufdatum in PostgreSQL. PostGIS nutzt einen räumlichen Index. Ohne Erweiterung stehen SQL-Koordinatenfilter und der bestehende Speicher-Cache bereit.
- Online-Administratoren erhalten ein Dashboard für Serverstatus, Ankündigungen, Kick und Audit. Adminrechte werden auf dem Server geprüft. Mute und Ban sind kontoweit für alle Charaktere des jeweiligen Kontos und lassen sich aufheben. Die öffentliche Mehrspieler-Betriebsprüfung steht aus.

## Persistenz auf dem Entwicklungsbranch
- Kampf-Fortschritt und Logout werden nach erfolgreicher Speicherung bestätigt. Dateispeicher und PostgreSQL/PostGIS sind mit dem neuen Levelaufstieg-/Reconnect-Test geprüft. Solo-Worker und IndexedDB-Wiederherstellung sind im Chromium-Build unter `/NewAgeMMO/` geprüft.
- Die Geräteprüfung und der Nachweis der Veröffentlichung dieses Stands stehen aus. Einzelne Dokumente werden geordnet geschrieben. Systemübergreifende Wirtschaftsaktionen benötigen weiterhin echte Mehrdokument-Transaktionen.

Legende: ✔ implementiert/geprüft · ◐ implementiert/ungeprüft · ◔ teilweise · ✖ offen

**Geprüft durch Ausführung:** `npm run typecheck`, `npm run build`, `npm test` (Server-Integrationstest, 28 Prüfungen: Registrierung, Charakter, Reise, Kampf, EXP/Gold, Persistenz nach Reconnect, 2 Spieler/Chat, Ablehnungen), Browser-E2E mit Chromium (Titel → Account → Charaktererstellung → Spiel → Reise → Kampf/Tod, keine Konsolenfehler).

| Bereich | Status |
|---|---|
| Anmeldeseite (Anmelden / Konto erstellen / Passwort vergessen / Optionen) | ✔ |
| Account, Login, Token-Resume, 3 Charakterplätze, Charaktererstellung mit Live-Vorschau | ✔ |
| Szenen-Grafik (18 Orte, Tag/Nacht, Wetter, prozedural), Charakterebenen, 27 Monsterarten, Effekte, Schadenszahlen, Sound/Musik (WebAudio) | ✔ (Optik vorläufig, prozedural) |
| Echtzeit-Point-and-Click-Kampf, 8 Klassen × 10 Skills, Passive, Ressourcen, Status/Buffs/DoT/Schilde, Summons | ✔ Kern geprüft; einzelne Skills ◐ |
| Gegner-KI, Elite, 4 Weltbosse mit Phasen, Welt-Events, Respawn, Loot (persönlich), Tod/EXP-Verlust | ◐ (Balance nicht gemessen) |
| Level 1–100, 9 Attribute, Training-EXP (exponentiell), Reset-Stein, Prestige | ◐ |
| Quests (12 Haupt, 15 Neben, 8 Klassen, 10 Berufe, 5 täglich, 3 versteckt, Fraktionswahl) | ◐ |
| 10 Berufe, ~420 Rezepte, Sammeln, Werkstätten, Offline-Produktionswarteschlange, Haltbarkeit/Reparatur | ◐ |
| NPC-Handel, direkter Handel (atomar), Auktionshaus, Stände, Crafting-Aufträge, Post, Lager | ◐ (Handel-Anfrage geprüft) |
| Pets (Brut, Rollen, Evolution, Zucht, Offline-Training) | ◐ |
| Housing (eindeutige Parzellen, wachsendes Angebot, Innenraum-Editor, Etagen, Garten, Miete, Gildenhaus) | ◐ |
| Gruppen, Gilden (Ränge, Lager, Skills, Krieg), Freunde, Chat, Emotes, Profile | ◐ |
| PvP: Arena, Schattenmoor-Zone, Duelle, Normalisierung | ◐ |
| Auto-Farm (zeit-/gebietsbegrenzt, Tränke, Abbruchbedingungen) | ◐ |
| PostgreSQL-Speicher + Migrationen | ◐ Code vorhanden, **nicht gegen echte DB getestet** (CI-Job vorbereitet) |
| PWA (Manifest, Service Worker, Icons) | ◐ Build ok, Installation nicht geprüft |
| Android-APK (Capacitor) | ◔ Release-Workflow mit festem Fingerabdruck. Signierter Build erfordert die bisherigen Schlüssel und GitHub-Einstellungen. |
| Docker Compose | ◐ nicht ausgeführt |
| Admin-Oberfläche | ✔ Dashboard, Audit, Kick, Mute und Ban serverseitig geprüft |
| Lasttest 50–100 Spieler | ✖ nicht gemessen |
| Physische Android-Abnahme | ✖ offen |

## v2-Ergänzung
| Bereich | Status |
|---|---|
| Reale Erde: MapLibre + OSM-Kacheln, GPS/virtuelle Bewegung, Einwilligungsdialog | ✔ im Browser geprüft (Solo, Playwright) |
| Dynamische Spawns (Zelle × 20-Min-Bucket, Stufe nach Entfernung zu Städten), Ressourcen, Dungeoneingänge, Quellen, Weltboss-Spawns | ✔ Server-Test; Interaktion/Kampfübergang ◐ |
| Reale Verankerung der 18 Spielorte (Entdeckung + Visit-Quests per Radius), Häuser mit gerundeter Geo-Position | ◐ |
| GPS-Manipulationsschutz (Speed/Teleport/Genauigkeit, Sperre), Datenschutz (Opt-in, 100 m Rundung, Löschfunktion) | ✔ Server-Test |
| PostgreSQL + PostGIS (Migrationen 001–003) | ✔ Integrationstest gegen lokales PostgreSQL 16 + PostGIS 3 |
| Solo-Modus (gesamter Server im Web Worker, IndexedDB) | ✔ im Browser geprüft |
| Grafik semi-realistisch (Licht, Texturen, Rim-Light, Effekte, Icons) | ◐ Screenshots geprüft; Performance auf Handy ungemessen |
| GitHub Pages / Release (APK) Workflows | ◐ siehe README/Deployment; Laufstatus siehe Actions |
| Öffentlicher Multiplayer-Server | ✖ benötigt externe Konten (Render/Neon) |

## Map-First-Umbau
| Bereich | Status |
|---|---|
| Karte als permanente Hauptansicht, Zoom/Drehung/Verschieben | ✔ (Browser-Test, Mobil-Viewport) |
| Keine Stadtansicht/„Erde“-Schaltfläche mehr | ✔ |
| NPCs, Werkstätten, Teleporter als Kartenobjekte mit Nähe-Interaktion | ✔ Server-Logik; Dialog über Karte geprüft (Server-Test) |
| Monster/Dungeons → Kampfszene und Zurück zur Karte | ✔ Logik; Szene im Browser nicht separat geprüft |
| Teleportportale und virtuelle Reisezeit | ✔ Geo-Integrationstest und Web-Build |
| Eroberbare Gebiete | ✔ Kolosseum und Moorwacht |
| Ereignisleiste, Kampfskills nur im Kampf, Chat eingeklappt | ✔ |

## Kartenstyles (sechs eigenständige Designsysteme)
- [implementiert] Underground, Metro Hell (ID metro-noir), West Coast, Frontier, Pixel Adventure, Neon District als eigene Layersätze mit gemeinsamem Layer-Vertrag (`apps/web/src/geo/styles/kit.ts`): eigene Straßenhierarchie, Gebäudedarstellung, Schienen, Grenzen, Muster/Texturen, Schriften, POI-Sprites, 3D-Gebäudematerialien und Satelliten-Overlay (nur Straßen/Grenzen/Labels über echten Bildern).
- [implementiert] Alte Style-IDs werden migriert (urban→metro-noir, vintage→frontier, adventure→west-coast, cyber/night-city→neon-district, pixel→pixel-adventure). Gameplay-Layer bleiben beim Wechsel unverändert oben; Kamera/Zoom bleiben erhalten (Browser-Test mit echter Karte, Mobilviewport).
- [bewusst nicht] Höhenlinien: OpenFreeMap liefert keine Höhendaten; Frontier zeigt keine erfundenen Konturen, nur Gipfelzeichen mit `ele` aus den Kacheln.
- [offen] Globus-Projektion (aktuell gestaltete Mercator-Weltübersicht), Test auf echtem iOS-Safari/Android-Gerät, Sprite-Politur.

## Update-System, Geschwindigkeit, Luftbilder, Vermietung
- [implementiert/geprüft] Web-Update: Build-ID (Commit) + `version.json` pro Build, Prüfung bei Start/Vordergrund/pageshow/online/alle 5 Min., kontrollierter Reload mit Schleifenschutz (max. 3 Versuche, Backoff), Vormerken bei Szene/Handel/Reise/Dialog, Anzeige in den Optionen. Browser-Test (Chromium/Playwright, **keine echte iPhone-Abnahme**): neue Build-ID → Reloads begrenzt, localStorage bleibt, Offline-Start funktioniert. Details: `docs/UPDATE_SYSTEM.md`.
- [implementiert/geprüft] Gespeicherte Wege: Geschwindigkeit wird beim Laden aus dem Fortbewegungsprofil abgeleitet (Gehen 5 km/h); Servertest.
- [implementiert/geprüft] Satellit: LGLN DOP20 (20 cm) in Niedersachsen; Test Braunschweig-Weststadt z18 (40 Detailkacheln HTTP 200). Außerhalb: Straßenkarte mit Hinweis.
- [implementiert/geprüft] Vermietung: Wochenmiete (5 % des Kaufpreises, min. 100 Gold), Verlängerung bis 4 Wochen, Beenden ohne Erstattung, Ablauf nur bei leerer Immobilie; Solo und Online über denselben Servercode; Servertest.

## iOS-Härtung und Tagesbelohnung
- Mobile Layout: `apps/web/src/styles.css` (Abschnitt „iOS/Mobil-Härtung“), `apps/web/src/viewport.ts`, Charaktererstellung in `ui/Screens.tsx`.
- Server: `dailyLogin` in `apps/server/src/chars.ts` (Felder `loginStreak`/`lastLoginDay` optional, bestehende Spielstände bleiben gültig), Test `apps/server/tests/daily-login.ts`.
- Client: Einführungs-Tutorial in `ui/Game.tsx` (localStorage `nam.tutorial`).

## Erfolge, Titel, Bestiarium
- Handler `achList`/`achClaim`/`achTitle`; Felder `achClaimed`/`title` optional im Charakter. Test `apps/server/tests/achievements.ts`.

## Kartenstyles überarbeitet
- West Coast: heller Stadtatlas (flache Farben, weiße Straßen, runde Marker); Metro (ID `metro-noir`, Label „Metro Hell“): helle Navigationskarte; Frontier: farbigeres Pergament; Neon District: Cyberpunk in Gelb/Cyan; Underground: aufgehellt. Dunkle Multiply-Ebene über der Karte entfernt. Vorschauen und Vergleichsbilder neu gerendert.

## Streifende Monster, Fahrzeughändler, 3D-Fassaden
- Monster: `roamPos`/`roamRadius` (shared), Anwendung in `geoObjects` (`apps/server/src/geo-world.ts`), Client-Tick in `GeoScreen.tsx`.
- Fahrzeuge: Dienste `bikes|motos|cars|creatures|hover`, NPCs `radler`, `biker`, `autohaus`, `stallmeister`; Test `apps/server/tests/roaming-vehicles.ts`. Bestehende Reittiere bleiben erhalten; Händler für Reittiere sind jetzt `stallmeister` (Aurelia-Platz), Schwebebretter bei der Ingenieurin.
- 3D-Fassaden: zurückgenommen (Fenster auf Dächern). 3D City zeigt einfarbige Gebäude nach Höhe.

## Realistische 3D-Gebäude
- Neu: `apps/web/src/geo/buildings3d/` (types, shape, colors, arch, geometry, tiles, osm-enrich, environment, props-geo, shaders, sun, quality, looks, layer, index). Einstellung `mapQuality` (Kartengrafik) in den Optionen. Test: `apps/web/tests/buildings3d.ts`. Messung im Software-Renderer (Braunschweig Innenstadt, Zoom 17,3, Neigung 60°): Hoch ≈ 56 k Dreiecke / 51 Draw-Calls (2.400 Gebäude), Mittel ≈ 16 k / 24, Niedrig ≈ 4,5 k / 5.
- Fassadentextur über MapLibre-Extrusion bleibt entfernt; die alte `buildings`-Extrusion dient nur noch als Rückfallebene.
- Fassaden-Paket: Texturatlas `apps/web/public/textures` (ambientCG, CC0; Skript `scripts/build-facade-atlas.py`), geladen von `layer.ts` (Fallback prozedural), Licht/Material in `shaders.ts`, Paletten und Baujahrlogik in `colors.ts`/`arch.ts`. Looks wirken nur auf Vegetation und Laternen. Fensterlicht erst bei `uNight` > 0,6.

- Dynamische Gegnerstufen (schwach −3..−1, normal ±2, stark +3..+5, Elite +5..+10, 1–100) statt Zonen-Stufensperren; Gefahrenzonen-Karte entfernt. Skalierung: `packages/shared/src/balance.ts` (`scaledMobLevel`/`scaleMobStats`), Anwendung in `apps/server/src/geo.ts`.

- Gegnerskalierung serverweit ortsunabhängig (Normal ±2, stark +3..5, Elite +5..10; ≥5 Gegner in 150 m; Zonen-/Ortsstufen entfernt), identisch für GPS/virtuell; Test `tests/enemy-scaling.ts`.
- Astra: Kartenstufen und Instanzwerte für Ätherstürme gekoppelt, schwache Gegner ergänzt und gewöhnliche Begegnungssperren pro Figur gespeichert.
- Astra (Paket Mobil/Altspielstand): Logo-Größe am Startbildschirm korrigiert; Regressionstest für Altspielstände ergänzt. Offen: P1–P3 und Geräteabnahme.
- Astra (Sitzung 2): PR #14 integriert; Kernschleifen-Test; angekündigte Boss-Angriffe; Querformat-Seitenleiste ohne Überdeckung durch Chat.
- Gameplay-Ausbau (Sitzung 3): siehe `docs/ASTRA_PROGRESS.md` (Sitzung 3). Server: `dungeon-run.ts`, `dungeons.ts`, `crafting.ts`, `guild-quest.ts`, `exploration.ts`; Daten: `game-data/src/dungeons.ts`, `guild.ts`, erweiterte `quests.ts`/`classes.ts`/`pets.ts`/`furniture.ts`/`professions.ts`.
- Phase 2: Dungeon-Läufe benutzen begehbare Kammern und den vorhandenen Echtzeitkampf. Neonkrater endet in Omega-Primes Reaktorkammer.
- Phase 2: Klassenpfade, Miras verzweigte Signalquest, größenabhängige Innenräume, direkte Immobilieninteraktion und drei zusätzliche Gebietspunkte.
- Phase 3: Durchgehende Dungeongänge, Minikarte, Rastpunkte, optionale Wächter, Pfadtalente, Vorlagen und begehbare Gildenetagen umgesetzt.

## Kartenregression und Veröffentlichung

- `6aa0b74` registrierte die IDs `sh` und `mv` zusätzlich zu den vorhandenen Einträgen aus `39ded4e`. MapLibre wies dadurch sogar die Standardkarte beim Start zurück. Die zusätzlichen Quellen haben eigene IDs. Der Stilvalidator meldet die Dubletten im alten Stand. Der Chromium-Test prüft Kartenstart, Straßenkacheln und 21 Typ-/Style-Kombinationen mit Testkacheln.
- CI prüft Sitzungsverifikation an Auth-Fixtures, WebSocket-Spielabläufe und PostgreSQL/PostGIS mit temporären Testdaten. Pages und Release benötigen das CI-Ergebnis. Der Render-Build prüft Typen, Tests und den Web-Build. Für Live-Abnahme sind echte E-Mail- und Geräteflüsse sowie externe Dienstprüfungen erforderlich.
- Der Online-Kontoschnitt in `ca88c8b` entfernte die frühere Solo-Implementierung einschließlich lokaler Worker-Spielstände und Export. Alte Solo-Funktionalität und der Bezug zum GDD bleiben offen. Bestehende Produktionsdaten wurden für die Kartenkorrektur nicht migriert.

- MapLibre GL JS 5.24.1 schließt GHSA-jrc7-96c5-q579. Die Three.js-Gebäudeschicht verwendet die Projektionsmatrix der aktualisierten Custom-Layer-Schnittstelle. CI blockiert kritische Advisories in Produktionsabhängigkeiten.

## Regressionsprüfung nach Kontomigration
Sitzungsprüfung ausfalltolerant, prototypsichere Datentabellen, Wiederverbindung auf allen Bildschirmen, Handler-Fuzz- und Browser-Ablauftest. Details: DEVELOPMENT_QUEUE.md.

- Mobiles Viewport-Layout: `.app` nutzt keine JS-Pixelhöhe (`--app-h`) mehr, sondern `inset:0` in `.shell`; UI-Skalierung (`zoom`) verkleinert die Fläche nicht mehr. Nur die Tastatur setzt `--kb`. Regression: `apps/web/tests/game-flow.mjs` (Größen × Ausrichtung × Skalierung).

- Phase 1 (Stabilität/Performance): siehe `docs/ROADMAP.md`. Automatisiert geprüft: GPS-Filter und Grafikstufen (Unit), Protokollversion/Ping/Offline-Reise (Server), Viewport/Spielablauf (Browser). Nicht geprüft: Messwerte auf echten Geräten.

- Phase 2 (Grafik): siehe `docs/ROADMAP.md`. Item-/Skill-Icons nutzen lizenzierte Glyphen; Karten-Stil „Arcane Tactical“ ergänzt. Figuren/Monster bleiben prozedural.

- Phase 2: Pixel-Sprite-Atlas für Figuren/Monster/NPCs/Pets zurückgenommen; prozeduraler Renderer wieder aktiv (Symbole, HUD, Kartenstile, Audio unverändert). Namensschilder überlappungsfrei, Dekor/Rohstoffe aus dem Kampfbereich ausgeblendet. Künftig keine Pixel-/Retro-Grafik.

- Phase 3 (Audio): prozedurale Töne ersetzt durch CC0-Clips (lazy, MP3, Cache). Musik wechselt nach Ort/Kampf/Boss/Nacht, Umgebung nach Wetter/Ort/Tageszeit; getrennte Regler (Gesamt, Musik, Effekte, Umgebung, Oberfläche) und Stummschalter im HUD, persistiert. Limiter, Stimmenlimit, Wiederholungsschutz; Hintergrund/Unterbrechung/Akku behandelt. Geräteabnahme offen.

- Phase 4 (Onboarding & Early Game): Starterlager mit Mentorin Lia an jedem Ort (Ratten, Rohstoffe, Feldwerkbank), Einführungsquests t1–t4, geführte Karten mit klassenspezifischen Hinweisen, Fortschritt serverseitig an der Figur, überspringbar/wiederholbar; Zurück-Geste, Akkusparmodus, Vibration. Geräteabnahme offen.
- Phase 5 (Fix): Kartenbegegnung mit Anlaufzeit `encounterGraceMs` (Spieler und Gegner schlagen erst nach 1,5 s); Teilursache des sporadisch fehlenden Zielrahmens (Gegner starb im ersten Tick vor Ankunft der Kampfansicht); Fehler auf `main`-CI trat danach weiter auf, Diagnose im Test ergänzt. Strenger Test ohne Wiederholungen; Regression in `mob-level-sync.ts`. Geräteabnahme: Phase 10.
- Phase 5 (Kampf & Klassen): siehe DEVELOPMENT_QUEUE; Dynamische Gegnerskalierung, Auto-Angriff/-Farm, normalisiertes PvP (Synergien nur PvE), Sechs-Slot-Leiste und mobile Steuerung unverändert; glatter Renderer erhalten.

- Phase 6 (Lebendige Welt): Weltereignisse (3 Themen, 3 Phasen, Koop-Boss, Ränge, Einmal-Belohnung, Persistenz), Spuren, Himmel/Wetter/Strömung, Nachtwesen, Ressourcenerschöpfung und Landgarantie umgesetzt und getestet (`tests/world-events.ts`). Nicht geprüft: echte GPS-Geräte, Langzeitlast.
- Phase 7 (Multiplayer, Berufe, Wirtschaft): Gruppenführung/Würfeln/Ziele/Gruppenskalierung, Unterstützungsbeitrag, Marktrework mit Gebührenmodell, Resonanz-Herstellungsketten und Möbel umgesetzt und getestet (`tests/phase7.ts`). Nicht geprüft: Marktlast mit vielen Spielern.
- Phase 8 (Fraktionen, Gilden, Wohnen): regionaler Einfluss, Fraktionsausrüstung/-kosmetik, Gildenrechte/Kassenbuch/Wochenziele/Verbesserungen, Gebietsherausforderung und Fraktionsfenster, Wohnklassen mit Grenzen und Pet-Einrichtungen umgesetzt und getestet (`tests/phase8.ts`). Nicht geprüft: Langzeitbalance der Einflusswerte, Lasttest.
- Phase 9 (Story, Progression, Endgame): Kampagne „Zwielichtjahre 2030“ (10 Kapitel, 40 Aufträge, Klassentexte, weltweit über Mira), Klassenmeisterschaft, 15 Sammlungen, Weltenverträge mit Marken-Ladentisch, Dungeon-Tiefenstufen mit Wochenaffixen, Gefährtenhaltung/Bindung umgesetzt und getestet (`tests/phase9.ts`). Nicht geprüft: Spielbalance über viele Spielstunden (Marken-/Meisterschaftsraten), eigenständige neue Dungeon-Karten (nicht umgesetzt), Geräteabnahme (Phase 10).
- Kampf-HUD, Belohnungsübersicht/-verlauf und ambiente NPCs umgesetzt und getestet (`tests/living-world.ts`). Nicht geprüft: Darstellung auf echten Geräten; NPC-Wege sind Luftlinien (kein Straßenrouting).
