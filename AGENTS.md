# AGENTS.md – Arbeitsregeln für Coding-Agenten für NewAgeMMO
Kanonische Anforderungen: `docs/GDD.md` (Spielkonzept), `docs/ARCHITECTURE.md` (Technik), `docs/DEVELOPMENT_QUEUE.md` (Aufgaben), `docs/DEVELOPMENT_HANDOFF.md` (Fortsetzung). Keine Vollkopien hier.

## Map-First (verbindlich)
- Hauptansicht ist immer die Weltkarte (`apps/web/src/geo/GeoScreen.tsx`); Kämpfe/Dungeons = Szene (`scene`-Nachricht), danach `geoFlee`.
- Jedes Spielobjekt braucht eine geografische Position (`packages/game-data/src/geo.ts`: `placeNear`/Anker) und erscheint in `geoObjects()` (`apps/server/src/geo.ts`).
- Ortswechsel auf der Karte: `setLocSilent`/`zoneAt` (keine Ladebildschirme). Interaktionen über `geoInteract`.
- Keine separate „Erde“-Schaltfläche; GPS/Virtuell-Umschaltung über die HUD-Pille (`geoBus`).

## Regeln
- Server ist autoritativ: Client sendet nur Absichten; EXP, Gold, Items, Kampf, Handel werden ausschließlich in `apps/server` entschieden.
- Inhalte datengetrieben in `packages/game-data` (stabile IDs, `validateData()` muss leer sein). Formeln/Balance zentral in `packages/shared/src/balance.ts`.
- Neue Nachrichten: Handler in `apps/server/src/*.ts` per `H.name = (p, m) => string|void|obj` (String = Fehlertext). Eingaben immer validieren (`S()`, `N()`).
- Kampf-Fortschritt und Logout erst nach bestätigter Speicherung melden. Spielfortschritt gehört zum Supabase-Konto und wird ausschließlich vom Spielserver gespeichert.
- Transaktionen (Handel/Markt/Gilde) laufen synchron im Speicher und werden danach persistiert; Items haben eindeutige `uid`.
- Geografische Kataloge nur aus belegten, lizenzkonformen Quellen veröffentlichen. Testgeometrie bleibt im Test. Straßenrouten brauchen einen realen Routinggraphen, virtuelle Luftlinien eine eigene Kennzeichnung.
- Grafik/Ton sind prozedural (`apps/web/src/render`, `apps/web/src/audio.ts`); keine fremden Assets ohne Eintrag in `docs/ASSET_LICENSES.md`.
- Vor Abschluss: `npm run typecheck`, `npm test`, `npm run build`. Keine Secrets committen. Keine destruktiven Git-Operationen.
- Nach jedem Paket: `docs/DEVELOPMENT_QUEUE.md` + `docs/IMPLEMENTATION_STATUS.md` aktualisieren, committen.

## Regressionsschutz und Veröffentlichung (verbindlich)

- Bereits funktionierende Features nur mit ausdrücklicher Genehmigung entfernen oder überschreiben. Bei Regressionen die letzte funktionierende Git-Revision und die verursachende Änderung belegen. Den Fehler zunächst mit einem fehlschlagenden Test nachweisen und den Test dauerhaft behalten.
- Geschützt sind Kontoanmeldung, Registrierung, Sitzungswiderruf und Kontotrennung, Charakterplätze und Speicherung nach Reconnect, Kartenstart, alle Kartentypen und Styles, Markierungen, GPS-Einwilligung und Standortvalidierung, virtuelle Bewegung und Routen, Kampfbelohnungen, NPC-Dialoge und Questfortschritt.
- Der gemeinsame CI-Workflow prüft Typen, Serverlogik, PostgreSQL/PostGIS, MapLibre in Chromium und den Web-Build. Pages und APK/PWA benötigen diesen Workflow für denselben Commit. Der Render-Docker-Build muss Typprüfung und Regressionstests bestehen. Render-Autodeploy auf erfolgreiche GitHub-Prüfungen beschränken.
- Regressionstests verwenden isolierte Testdaten und deterministische Fixtures. Supabase-E-Mail, echte Standortgeräte und externe Karten-/Routinganbieter separat verifizieren. Produktionskonten, Charaktere, Fortschritt und Datenbank niemals für Tests löschen, zurücksetzen oder überschreiben.
- Bei Client-Updates Build-ID, HTML, Service Worker und erreichbare Assets prüfen. Die Aktualisierung muss auf Änderungen in einem neuen Build reagieren und laufende Spielsitzungen erhalten. Jede Veröffentlichung am ausgelieferten Commit und an den kritischen Benutzerpfaden verifizieren.
