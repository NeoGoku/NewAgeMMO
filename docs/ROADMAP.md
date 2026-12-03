# Roadmap (12 Phasen: Grafik = Phase 2, Audio = Phase 3 eingeschoben)
Status: `[fertig]`, `[laufend]`, `[offen]`. Detailaufgaben stehen in `docs/DEVELOPMENT_QUEUE.md`, Umsetzungsstand in `docs/IMPLEMENTATION_STATUS.md`.

1. **Technische Stabilität & Performance** `[fertig, Geräteabnahme offen]` – mobile Rendering-Leistung, GPS-Qualität, Wiederverbindung, Reisen, Routing, räumliche Abfragen, Versionssicherheit. Details unten.
2. **Grafik & visuelle Identität** `[fertig, Geräteabnahme offen]` – lizenzierte Item-/Skill-Glyphen, Arcane-Tactical-Kartenstil, Marker im Kartenraum, UI-Schrift/HUD-Politur, Loot-Effekt, CC0-Sprite-Atlas für Figuren (modular, mit Ausrüstung), Monster, Bosse, NPCs, Pets samt Animationen. Details unten.
3. **Audio & Atmosphäre** `[fertig, Geräteabnahme offen]` – CC0-Effekte/Musik/Umgebung, getrennte Lautstärken (Gesamt/Musik/Effekte/Umgebung/Oberfläche) + Stummschalter im HUD, dynamische Musik (Ort/Kampf/Boss/Nacht), Wetter-/Ortsumgebung, Limiter + Stimmenlimit, Mobile-Unlock/Hintergrund/Unterbrechung.
4. **Onboarding & Spielgefühl** `[fertig, Geräteabnahme offen]` – interaktive Einführung (7 Schritte mit Fortschrittserkennung, Hervorhebung, Wiederholen), Android-Zurück-Geste schließt Fenster, manueller Akkusparmodus, Vibration, Tipp-Rückmeldung.
5. **Kampf- & Wirtschaftsbalance** `[offen]` – Spieltests/Simulation über Stufe 1–100, Drop-/Gold-/EXP-Kurven, Elite-/Boss-Feintuning.
6. **Weltinhalte** `[offen]` – Abzweige in Dämonenkluft, Himmelsturm, Void-Herz; eigenständige Dungeon-Karten; weitere Geo-Quests.
7. **Story & Dialoge** `[offen]` – regional verankerte Handlungszweige, differenzierte Klassenaufgaben, prozedurale Szeneninszenierung.
8. **Soziales & Weltereignisse** `[offen]` – Gildenterritorien, Gildenräume, Weltereignisse, Gruppeninhalte.
9. **Housing, Handwerk & Begleiter** `[offen]` – geografische Wohnobjekte, Handwerkstiefe, Pets.
10. **Asset-Endpolitur** `[offen]` – handgemachte Hauptassets (siehe ASSET_LICENSES.md), Kartenstil-Politur, Wandtexturen für 3D-Gebäude.
11. **Betrieb & Sicherheit** `[offen]` – Lasttest 50–100 Spieler, Monitoring, Backup/Restore-Automation, Admin/Moderation.
12. **Beta & Store-Release** `[offen]` – öffentlicher Server, iOS/Android-Abnahme, Store-Vorbereitung.

## Phase 1 – Fortschritt
| Bereich | Stand |
|---|---|
| Adaptive Grafik (Canvas2D + MapLibre) | fertig: zentraler FPS-Monitor, 4 Stufen (Pixeldichte/Effekte), Akkusparen, Karte auf Pixeldichte ≤ 2 gekappt (`apps/web/src/perf.ts`) |
| GPS-Genauigkeit/Drift/Takt | fertig: Client-Filter (Ungenauigkeit, Ausreißer, Stand-Jitter, adaptive Rate, Pause im Hintergrund), Server-Toleranz genauigkeitsabhängig (`gps-filter.ts`, `geo.ts`) |
| WebSocket-Wiederverbindung | fertig: Liveness-Ping (auch in der Charakterauswahl), sofortige Erkennung toter Sockets bei Rückkehr/Online/pageshow, vollständiger Zustand per `resume`+`enter` |
| Offline-Reisen | verifiziert: Zeitstempel-basiert, Ankunft serverseitig (Test `phase1-stability.ts`) |
| Routing | fertig: Entprellen der Vorschau, 20-s-Timeout statt 10 s, Server mit Cache/Timeout/Failover (Bestand); UI kennzeichnet „geschätzt, keine Echtzeit-Navigation“ |
| PostGIS/Räumliche Abfragen | Bestand verifiziert (GiST-Indizes `geo_objects`, `osm_points`, Zellenraster, 96 Mob-Limit, Marker-Clustering); keine Änderung nötig |
| Versionssicherheit | fertig: `PROTOCOL` im `resume`, veraltete Clients werden abgewiesen und lösen Update aus; Gegenrichtung ebenfalls |
| Geräteabnahme | offen (echtes Android/iOS, Akku-/FPS-Messung auf Zielgeräten) |

## Phase 2 – Fortschritt (Grafik & visuelle Identität)
| Bereich | Stand |
|---|---|
| Lizenzierte Assets | fertig: 51 game-icons.net-Glyphen (CC BY 3.0) für Items/Skills, lazy als eigener Chunk, getönt/beleuchtet/mit Rarity-Glow; Rajdhani (OFL) als UI-Schrift; Lizenzen in `ASSET_LICENSES.md` + `THIRD_PARTY_NOTICES.md` |
| Figuren/Monster/Bosse/Pets/NPCs | fertig: Atlas „Dungeon Crawl Stone Soup Tiles“ (CC0, 772 Sprites, 202 KB, lazy). Figuren modular aus Basis/Haar/Rüstung/Hose/Schuhe/Handschuhe/Helm/Waffe/Schild je Klasse, Look und Ausrüstung (gebacken + gecacht, Kontur, Treffer-Silhouette); 27 Monsterarten (je 2–6 Varianten, Tönung), 12 Begleiterarten, NPC-Dolls; Reittiere und Beschwörungen nutzen dieselben Sprites; Rückfall auf die alten prozeduralen Renderer bis der Atlas geladen ist |
| Animationen | fertig (prozedural auf Sprites): Atmen/Idle, Laufen (Hüpfen/Neigung), Schlag (Ausholen-Schlag-Rückführung der Waffe), Zauber (Stab hebt sich, Leuchten), Treffer (Rückstoß, Quetschung, weißer Flash, Funkenstern), Tod (Kippen/Verblassen) |
| Effekte | Treffer-Funken und Loot-Effekt (Bodenring + Funken, nur bei voller Grafikstufe) ergänzt; Schadenszahlen/Spell-FX/Wetter bestanden bereits und bleiben |
| Karteneinbindung der Entitäten | fertig: Marker skalieren mit Zoom, Bodenschatten flacht mit Neigung ab, Glas-/Bodenkontakt-Optik |
| Arcane-Tactical-Kartenstil | fertig: optional (7. Stil), Ley-Linien (Hauptachsen/Schienen), pulsierende Anomalien an Wahrzeichen (nur volle Stufe), 3D-Gebäude-Look, Vorschaubilder aus echter Karte; alle bisherigen Typen/Stile unverändert |
| HUD/Typografie | fertig: UI-Schrift, Fensterköpfe, Schaltflächen, aktive Navigation; Steuerung unverändert |
| Mobile Leistung | Phase-1-Governor gilt weiter (Effekte/Anomalien aus bei Stufe > 0); Glyph-Chunk lazy, Tiles gecacht |
| Geräteabnahme | offen |

## Phase 3 – Fortschritt (Audio & Atmosphäre)
| Bereich | Stand |
|---|---|
| Assets | fertig: 114 Effekt-Clips (Kampf, Waffen, 10 Zauberschulen, Monster/Boss/Pet, Schritte, Beute, UI), 7 Musikstücke, 4 Umgebungsschleifen; alle CC0, dokumentiert |
| Musik | fertig: Auswahl nach Ortsgruppe (Stadt/Wildnis/Dungeon/Dunkel/Arena), Kampf, Boss, Nacht (lokale Uhrzeit); Überblendung 0,7–2,2 s |
| Umgebung | fertig: Regen/Sturm, Wind (Berge/Himmel/Schnee/Sturm), Vögel (tagsüber in Park/Wildnis), Dungeon-Hall; Pegel folgen Wetter/Ort/Tageszeit |
| Mix | fertig: Busse Musik/Effekte/Oberfläche/Umgebung, Limiter, max. 14 Stimmen, Mindestabstand je Effekt, Varianten ohne Wiederholung, leichte Tonhöhenvariation |
| Bedienung | fertig: HUD-Stummschalter (Kartenleiste + Kampfansicht), 5 Regler + Stumm in den Einstellungen, alles in `nam.settings` gespeichert |
| Mobile/Akku | fertig: Entsperren per Geste, `interrupted`-Wiederaufnahme, Suspend im Hintergrund/stumm, Lazy-Laden + Cache, Puffer-Freigabe |
| Geräteabnahme (Android/iOS) | offen |

## Phase 4 – Fortschritt (Onboarding & Spielgefühl)
| Bereich | Stand |
|---|---|
| Einführung | fertig: Schritte Willkommen, Bewegen, Kämpfen, Rückkehr, Inventar, Quests, Mehr; erkennt Aktionen selbst (`tutorial.ts`), hebt Navigationsknöpfe hervor, überspringbar, in den Einstellungen wiederholbar |
| Android-UX | fertig: Zurück-Taste/-Geste schließt Fenster (`useBackClose`), Landscape-Karte der Einführung bestand bereits |
| Akku | fertig: manueller Akkusparmodus (Auflösung/Effekte wie Stufe 2, Vibration aus) zusätzlich zur Automatik < 20 % |
| Feedback | fertig: Vibration bei kritischem Treffer, erlittenem Schaden, Stufenaufstieg, Tod (abschaltbar); Tipp-Skalierung auf Navigation/Pills/Skillleiste |
| Geräteabnahme | offen |
