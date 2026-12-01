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
