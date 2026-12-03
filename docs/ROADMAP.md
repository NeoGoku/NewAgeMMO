# Roadmap (10 Phasen)
Status: `[fertig]`, `[laufend]`, `[offen]`. Detailaufgaben stehen in `docs/DEVELOPMENT_QUEUE.md`, Umsetzungsstand in `docs/IMPLEMENTATION_STATUS.md`. Die ursprünglichen Phasen „Story & Dialoge“ und „Weltinhalte“ sowie „Soziales“ und „Housing/Handwerk/Begleiter“ sind zusammengelegt; alle dokumentierten Restaufgaben bleiben erhalten.

1. **Technische Stabilität & Performance** `[fertig, Geräteabnahme in Phase 10]` – mobile Rendering-Leistung, GPS-Qualität, Wiederverbindung, Reisen, Routing, räumliche Abfragen, Versionssicherheit. Details unten.
2. **Grafik & visuelle Identität** `[fertig, Geräteabnahme in Phase 10]` – lizenzierte Glyphen, Arcane-Tactical-Kartenstil, Marker im Kartenraum, UI-Schrift/HUD, glatte prozedurale Figuren/Monster (Pixel-Sprites verworfen). Rest: echte Frame-Animationen, Reittier-Sprites (siehe Phase 8).
3. **Audio & Atmosphäre** `[fertig, Geräteabnahme in Phase 10]` – CC0-Effekte/Musik/Umgebung, fünf Lautstärken + HUD-Stummschalter, dynamische Musik, Wetter-/Ortsumgebung, Mobile-Lebenszyklus. Rest: Donner bei Sturm, Pet-Laute im Kampf.
4. **Onboarding & Early Game** `[fertig, Geräteabnahme in Phase 10]` – Starterlager mit Mentorin überall (auch ländlich), Einführungsquests, geführte Karten mit Hervorhebung, klassenspezifische Hinweise, serverseitig gespeicherter Fortschritt, überspringbar/wiederholbar, Zurück-Geste, Akkusparmodus, Vibration.
5. **Kampf & Klassen** `[fertig, Wirtschaftsbalance offen]` – Synergien/Spezialisierungen aller acht Klassen, Gegner-KI (Unterbrechen, Ausweichen, Bossschild, Zielwechsel, Schwächungen), Pet-/Beschwörer-Synergien, Schadensfeedback, Klassenbalance 1–100 per Test. Rest: Wirtschaft (Drops/Gold/EXP) – Spieltests/Simulation über Stufe 1–100, Drop-/Gold-/EXP-Kurven, Elite-/Boss-Feintuning; Feinschliff der ersten 30 Minuten anhand von Spieldaten.
6. **Weltinhalte & Story** `[umgesetzt, Browser-/Geräteabnahme in Phase 10]` – Masterprompt-Phasen 6 und 9: lebendige Welt (Weltereignisse, Spuren, Himmel/Wetter, Landregionen), Kampagne „Zwielichtjahre 2030“ (10 Kapitel, 40 weltweit spielbare Aufträge für Stufe 1–100 mit Klassentexten), Dungeon-Tiefenstufen mit Wochenaffixen, Meisterschaft/Sammlungen. Offen: eigenständige Dungeon-Karten (die Läufe nutzen weiter die Raumfolgen und Expeditionspfade).
7. **Soziales, Housing & Begleiter** `[umgesetzt, Last-/Geräteabnahme in Phase 10]` – Masterprompt-Phasen 7, 8 und 9: Gruppenspiel, Markt, Resonanz-Herstellung, Fraktionen/regionaler Einfluss, Gildenverwaltung und -gebiete, Wohnklassen, Gefährtenhaltung und Bindung, Level-100-Endgame (Weltenverträge, Marken-Ladentisch).
8. **Asset-Endpolitur** `[offen]` – handgemachte Hauptassets (siehe ASSET_LICENSES.md), Kartenstil-Politur, Wandtexturen für 3D-Gebäude, echte Frame-Animationen, Reittier-Sprites.
9. **Betrieb & Sicherheit** `[offen]` – Lasttest 50–100 Spieler, Monitoring, Backup/Restore-Automation, Admin/Moderation.
10. **Beta & Store-Release** `[offen]` – öffentlicher Server, **physische Geräteabnahme Android/iOS aller bisherigen Phasen** (Audio-Unterbrechungen, Akku/FPS, Vibration, Zurück-Geste, echtes GPS), Store-Vorbereitung.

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
| Geräteabnahme | offen, zurückgestellt auf Phase 10 (echtes Android/iOS, Akku-/FPS-Messung) |

## Phase 2 – Fortschritt (Grafik & visuelle Identität)
| Bereich | Stand |
|---|---|
| Lizenzierte Assets | fertig: 51 game-icons.net-Glyphen (CC BY 3.0) für Items/Skills, lazy als eigener Chunk, getönt/beleuchtet/mit Rarity-Glow; Rajdhani (OFL) als UI-Schrift; Lizenzen in `ASSET_LICENSES.md` + `THIRD_PARTY_NOTICES.md` |
| Figuren/Monster/Bosse/Pets/NPCs | fertig: prozeduraler, glatter Renderer (Pixel-Sprite-Atlas „Dungeon Crawl“ entfernt, Rücknahme nach Spielerurteil). Verbindliche Regel: keine Pixel-/Retro-Grafik in künftigen visuellen Verbesserungen, nur glatte, detaillierte, hochauflösende Grafik. Namensschilder werden überlappungsfrei zuletzt gezeichnet, Dekor/Rohstoffe verdecken den Kampfbereich nicht |
| Animationen | fertig (prozedural im Renderer): Atmen, Laufen, Schlag, Zauber, Treffer, Tod |
| Effekte | Treffer-Funken und Loot-Effekt (Bodenring + Funken, nur bei voller Grafikstufe) ergänzt; Schadenszahlen/Spell-FX/Wetter bestanden bereits und bleiben |
| Karteneinbindung der Entitäten | fertig: Marker skalieren mit Zoom, Bodenschatten flacht mit Neigung ab, Glas-/Bodenkontakt-Optik |
| Arcane-Tactical-Kartenstil | fertig: optional (7. Stil), Ley-Linien (Hauptachsen/Schienen), pulsierende Anomalien an Wahrzeichen (nur volle Stufe), 3D-Gebäude-Look, Vorschaubilder aus echter Karte; alle bisherigen Typen/Stile unverändert |
| HUD/Typografie | fertig: UI-Schrift, Fensterköpfe, Schaltflächen, aktive Navigation; Steuerung unverändert |
| Mobile Leistung | Phase-1-Governor gilt weiter (Effekte/Anomalien aus bei Stufe > 0); Glyph-Chunk lazy, Tiles gecacht |
| Geräteabnahme | offen, zurückgestellt auf Phase 10 |

## Phase 3 – Fortschritt (Audio & Atmosphäre)
| Bereich | Stand |
|---|---|
| Assets | fertig: 114 Effekt-Clips (Kampf, Waffen, 10 Zauberschulen, Monster/Boss/Pet, Schritte, Beute, UI), 7 Musikstücke, 4 Umgebungsschleifen; alle CC0, dokumentiert |
| Musik | fertig: Auswahl nach Ortsgruppe (Stadt/Wildnis/Dungeon/Dunkel/Arena), Kampf, Boss, Nacht (lokale Uhrzeit); Überblendung 0,7–2,2 s |
| Umgebung | fertig: Regen/Sturm, Wind (Berge/Himmel/Schnee/Sturm), Vögel (tagsüber in Park/Wildnis), Dungeon-Hall; Pegel folgen Wetter/Ort/Tageszeit |
| Mix | fertig: Busse Musik/Effekte/Oberfläche/Umgebung, Limiter, max. 14 Stimmen, Mindestabstand je Effekt, Varianten ohne Wiederholung, leichte Tonhöhenvariation |
| Bedienung | fertig: HUD-Stummschalter (Kartenleiste + Kampfansicht), 5 Regler + Stumm in den Einstellungen, alles in `nam.settings` gespeichert |
| Mobile/Akku | fertig: Entsperren per Geste, `interrupted`-Wiederaufnahme, Suspend im Hintergrund/stumm, Lazy-Laden + Cache, Puffer-Freigabe |
| Geräteabnahme (Android/iOS) | offen, zurückgestellt auf Phase 10 |

## Phase 4 – Fortschritt (Onboarding & Early Game)
| Bereich | Stand |
|---|---|
| Starterlager | fertig: persönlich, bei Bedarf verlegt (> 1,5 km entfernt); Mentorin Lia, 5 Ratten, 6 Rohstoffpunkte, Feldwerkbank (Alchemie) – an jedem Ort, auch ländlich/offline (`tutorial-camp.ts`, Test `apps/server/tests/tutorial.ts`) |
| Einführungsquests | fertig: t1 Erste Bewährung (Kampf, Starterrüstung nach Klasse), t2 Material sammeln, t3 Feldwerkbank (Heiltrank, Pet-Ei), t4 Kampfkunst; gleiche Belohnung für GPS und virtuell; Weltquests bleiben unverändert |
| Geführte Karten | fertig: 10 Schritte (Willkommen, Bewegen GPS/virtuell, Mentorin, Kampf, Sammeln, Herstellen, Ausrüstung, Pet, Skills, Abschluss) mit Hervorhebung (Karte/Navigation), klassenspezifischen Tipps, Ton/Vibration |
| Persistenz | fertig: Schritt/Abschluss/Lager an der Figur (`tut`), geräte-, verbindungs- und neustartfest; ältere Figuren gelten als abgeschlossen |
| Überspringen/Wiederholen | fertig: „Alles überspringen“ (Lager verschwindet, Quests bleiben bei Mentorin am Plaza), Wiederholung in den Einstellungen ohne Belohnungen |
| Android/Akku | fertig: Zurück-Geste schließt Fenster, manueller Akkusparmodus, Vibration, Tipp-Feedback |
| Geräteabnahme | offen, zurückgestellt auf Phase 10 |

## Phase 5 – Fortschritt
| Bereich | Stand |
| Zielrahmen-Fehler (PR #41) | Teilursache behoben: Kartenbegegnungen schlugen im ersten Tick zu (stark herunterskalierte Gegner starben vor Ankunft der Kampfansicht) → Anlaufzeit `GEO.encounterGraceMs`. Auf `main` trat der Fehler danach weiter auf (PR-Läufe grün); Ursache dort noch offen. Test bleibt streng (ein Versuch), bei Fehlschlag gibt `game-flow.mjs` nur Diagnose aus (Ziel, Ereignisse, Sockets, letzter Zustand) |

## Masterprompt Phasen 6–9 – Fortschritt
| Bereich | Stand |
|---|---|
| Phase 6 Lebendige Welt | fertig (Commit `2fa29e9`), Test `world-events.ts` |
| Phase 7 Multiplayer, Berufe, Wirtschaft | fertig (Commit `e096536`), Test `phase7.ts` |
| Phase 8 Fraktionen, Gilden, Wohnen | fertig (Commit `44fe6c1`), Test `phase8.ts` |
| Phase 9 Story, Progression, Endgame | fertig, Test `phase9.ts`: Kampagne (10 Kapitel/40 Aufträge, Klassentexte, Ereignis-/Handelsziele), Klassenmeisterschaft (10 Ränge × 8 Klassen), 15 Sammlungen, 8 Vertragsarten (täglich 5), Marken-Ladentisch, Tiefenstufen 1–20 mit 6 Affixen, Gefährtenhaltung/Bindung |
| Abnahme auf echten Geräten, Lasttest, Signierung | offen, Phase 10 |
