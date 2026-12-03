# Roadmap (10 Phasen)
Status: `[fertig]`, `[laufend]`, `[offen]`. Detailaufgaben stehen in `docs/DEVELOPMENT_QUEUE.md`, Umsetzungsstand in `docs/IMPLEMENTATION_STATUS.md`.

1. **Technische Stabilität & Performance** `[fertig, Geräteabnahme offen]` – mobile Rendering-Leistung, GPS-Qualität, Wiederverbindung, Reisen, Routing, räumliche Abfragen, Versionssicherheit. Details unten.
2. **Onboarding & Spielgefühl** `[offen]` – Tutorial, Android-UX (Gesten, Akku-Modus, Landscape), Eingabe-/Feedback-Politur.
3. **Kampf- & Wirtschaftsbalance** `[offen]` – Spieltests/Simulation über Stufe 1–100, Drop-/Gold-/EXP-Kurven, Elite-/Boss-Feintuning.
4. **Weltinhalte** `[offen]` – Abzweige in Dämonenkluft, Himmelsturm, Void-Herz; eigenständige Dungeon-Karten; weitere Geo-Quests.
5. **Story & Dialoge** `[offen]` – regional verankerte Handlungszweige, differenzierte Klassenaufgaben, prozedurale Szeneninszenierung.
6. **Soziales & Weltereignisse** `[offen]` – Gildenterritorien, Gildenräume, Weltereignisse, Gruppeninhalte.
7. **Housing, Handwerk & Begleiter** `[offen]` – geografische Wohnobjekte, Handwerkstiefe, Pets.
8. **Grafik & Audio** `[offen]` – handgemachte Hauptassets (siehe ASSET_LICENSES.md), Sound-Mix, Kartenstil-Politur, Wandtexturen für 3D-Gebäude.
9. **Betrieb & Sicherheit** `[offen]` – Lasttest 50–100 Spieler, Monitoring, Backup/Restore-Automation, Admin/Moderation.
10. **Beta & Store-Release** `[offen]` – öffentlicher Server, iOS/Android-Abnahme, Store-Vorbereitung.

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
