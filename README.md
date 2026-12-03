# NewAgeMMO

Kostenloses, grafikbasiertes Point-and-Click-MMORPG im alternativen Jahr 2030 (semi-realistische Urban Fantasy, Magie ist öffentlich bekannt) – **mit der realen Erde als Spielwelt** (OpenStreetMap + MapLibre, GPS oder virtuelles Laufen). Kein Echtgeldshop, keine Premiumwährung, alles erspielbar.

## ▶ Spielen & Downloads
| | Link |
|---|---|
| **Browser (GitHub Pages)** | https://neogoku.github.io/NewAgeMMO/ |
| **Windows-PWA** | Link oben in Edge/Chrome öffnen → Adressleiste „App installieren“ (Start → eigenes Fenster) |
| **Android-APK** | [Aktueller Release](https://github.com/NeoGoku/NewAgeMMO/releases/latest), Datei `NewAgeMMO-*.apk` |
| **Releases** | [Release-Archiv](https://github.com/NeoGoku/NewAgeMMO/releases) · Web-ZIP im jeweiligen Release |

> Details zur Android-Signatur und zu Updates stehen in der [Android-Dokumentation](apps/android/README.md).

### Spielkonto

Erstelle ein Konto mit Benutzername und Passwort (mindestens 6 Zeichen, keine E-Mail) und speichere die angezeigten Wiederherstellungscodes. Deine Charaktere und ihr Fortschritt sind automatisch auf Android, iOS und Desktop verfügbar. Eine Internetverbindung ist erforderlich. Frühere lokale Spielstände können nicht übernommen werden.

## Schnellstart

Für den Spielserver und den Client die [Supabase-Konfiguration](docs/CLOUD_SETUP.md) setzen.

```bash
npm ci
npm run dev:server      # Spielserver auf :8080
npm run dev:web         # Client auf http://localhost:5173
npm test
```

## Reale Erde

Die Weltkarte ist die Hauptansicht. Der virtuelle Modus unterstützt Tippen und einen Touch-Joystick. GPS nutzt die bestätigte Geräteposition. Kartendesign, Helligkeit, Zoom, Drehung und Neigung bleiben gespeichert. Die Satellitenansicht bietet eine globale Übersicht; für Straßen und Gebäude sind Standard und 3D vorgesehen. Die vorhandenen Spielorte bleiben verankert, während regionale NPCs, Monster, Eliten, Ressourcen und Bosse auch außerhalb dieser Orte erscheinen. Der Online-Server ergänzt öffentliche Orientierungspunkte aus OpenStreetMap und hält sie bei PostgreSQL auch über Neustarts vor.

Über die Questdetails lassen sich Questgeber, Zielgebiet und Abgabe auf der Karte verfolgen. Die GPS-Navigation zeigt die Richtung zum Ziel als Luftlinie. Im virtuellen Modus öffnet sie die Routenplanung. Die Tagesquest „Die Gegend erkunden“ weist ein serverseitig bestimmtes Zielgebiet in der jeweiligen Region zu.

## Kartenansicht, Reisen und Immobilien

Das Kartensymbol rechts oberhalb der Zoomtasten und **Mehr → Einstellungen → Kartenansicht** öffnen dasselbe Menü. Wähle Kartentyp und Kartenstyle getrennt. Fünf eigene Vorschaubilder erleichtern die Auswahl. Satellit nutzt den Style für die eingeblendeten Straßen, 3D zusätzlich für Gebäude.

Tippe im virtuellen Modus auf ein Ziel und wähle **Reise starten**, sobald eine Route und Reisezeit vorliegen. Straßen und Wege werden von einem konfigurierten Valhalla-Dienst geliefert. Der Joystick funktioniert ohne Routendienst. Eine gestartete Reise läuft nach Schließen der App zeitbasiert weiter, sofern sie nicht pausiert ist.

**Mehr → Immobilien** zeigt bei eingerichtetem Katalog die verfügbare Region und den eigenen Schnellreisepunkt. Die angebotenen Gebäude sind virtuelle Spielobjekte. Einrichtung und Lager verwenden das bestehende Housing. Die [Konfiguration](docs/DEPLOYMENT.md) erklärt Routing und den Braunschweig-Import.

## Aufbau

| Pfad | Inhalt |
|---|---|
| `apps/web` | React/TypeScript/Vite-Client: Titelbildschirm, Account, Charaktererstellung, Canvas-Szenen, HUD, alle Panels, WebAudio-Sound, PWA |
| `apps/server` | Node.js/TypeScript, WebSocket, serverautoritative Spielregeln, Supabase/PostgreSQL-Spielstände |
| `apps/android` | Capacitor-Konfiguration für die Android-Debug-APK |
| `packages/shared` | Gemeinsame Typen, Protokoll, Balance-Formeln |
| `packages/game-data` | Datengetriebene Inhalte: Klassen/Skills, Items, Gegner, Welt/NPCs, Quests, Berufe/Rezepte, Pets, Möbel |
| `database/migrations` | SQL-Migrationen (werden beim Serverstart automatisch angewendet) |
| `infrastructure` | Dockerfile, docker-compose |
| `docs` | GDD, Architektur, Roadmap, Status, Queue, Handoff, Asset-Lizenzen |

## Lizenz der Assets
Alle Grafiken und Töne werden zur Laufzeit prozedural erzeugt (Canvas2D / WebAudio) – siehe [docs/ASSET_LICENSES.md](docs/ASSET_LICENSES.md).
