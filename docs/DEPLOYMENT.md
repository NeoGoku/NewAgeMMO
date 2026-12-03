# Veröffentlichung & Hosting
**Automatisiert (GitHub Actions):** `pages.yml` baut/veröffentlicht die Browser-Version (Pages), `release.yml` baut nach Code-Änderungen auf `main` oder bei Tags `v*` das PWA-ZIP und bei eingerichteter Signierung eine Release-APK und legt ein GitHub Release an, `ci.yml` testet (inkl. PostgreSQL-Job).
## Einmalig nötig (kann nicht automatisiert werden, benötigt Repo-Admin)
1. **Pages aktivieren:** Repo → Settings → Pages → *Source: GitHub Actions*. (Das Workflow-Token darf Pages nicht selbst aktivieren.) Außerdem unter Settings → Environments → github-pages ggf. Tags `v*` als erlaubte Deployment-Quelle ergänzen.
2. **Release auslösen:** Tag `vX.Y.Z` pushen (oder Actions → *Release* → Run). Pages deployt von `main`/Tags.
## Spielserver und Konten

GitHub Pages hostet die statische Oberfläche. Ein separater Node-Spielserver hält die Verbindungen und speichert die Welt im vorhandenen Supabase-Projekt. Die [Kontokonfiguration](CLOUD_SETUP.md) dokumentiert Servervariablen, Bereitstellung und Produktionsschnitt.

## Datenschutz/Sicherheit
Siehe README „Reale Erde“; Standortdaten werden nicht dauerhaft präzise gespeichert (nur auf ~100 m gerundet im Charakter, löschbar).


## Karten und Android-Updates
- `OSRM_URL` (Standard `https://routing.openstreetmap.de`, FOSSGIS, kostenlos, faire Nutzung) ist der kostenlose Ausweichdienst für Straßenrouting, wenn weder Valhalla noch das gebündelte Gehwegenetz eine Route liefern; leer = aus. Der Luftlinien-Fallback bleibt erhalten.
- `OSM_OVERPASS_URL` setzt auf dem Online-Server den Overpass-Endpunkt. Standard ist ein Pool aus Dresel (zentrales Europa) und Private Coffee (weltweit). Benutzerdefinierte Endpunkte können als durch Kommas getrennte Liste gesetzt werden. Ein leerer Wert deaktiviert den Import. Anfragen verwenden gerundete Regionsgrenzen. PostgreSQL speichert bis zu 512 Regionen mit 24 Stunden Gültigkeit, PostGIS indiziert zusätzlich die Kartenpositionen. Der Speicher-Cache bleibt als Ausfallpfad erhalten.
- Für Android-Updates über dieselbe Installation den vorhandenen Signierschlüssel wiederverwenden. Die nötigen Actions-Secrets und die feste Zertifikatsvariable sind in [apps/android/README.md](../apps/android/README.md) dokumentiert.

## Online-Moderation
Die Online-Servervariable `ADMIN_USERS` enthält die Benutzernamen der Betreiberkonten (übernommene Konten auch ihre frühere E-Mail-Adresse) (kommasepariert). Verifiziere das Konto vor dem Eintragen. Das Dashboard zeigt Serverstatus und Audit und erlaubt Ankündigungen, Kick, dauerhaften Mute und Ban sowie deren Aufhebung.

## Sicherung des Spielstands

`scripts/backup.sh /geschütztes/backup-verzeichnis` erstellt über `DATABASE_URL` einen SQL-Dump der privaten Struktur `nam_game`. Ein Betreiber-Host mit kompatiblem `pg_dump` kann das Skript regelmäßig ausführen. Das Zielverzeichnis und die Datenbankverbindung müssen für den Backup-Benutzer geschützt sein. Supabase Auth separat über die Projekt-Sicherung sichern. Für einen Restore zuerst die zugehörigen Auth-Benutzer übernehmen und den Dump in einer isolierten Datenbank mit `psql -v ON_ERROR_STOP=1` prüfen.

### Verschlüsselte GitHub-Actions-Sicherung

Die Sicherung läuft täglich um 02:29 UTC, sobald `NAM_BACKUP_ENABLED=true` gesetzt ist. Nur das mit age verschlüsselte Archiv wird als GitHub-Actions-Artefakt gespeichert. Größenlimit 20 MB, Aufbewahrung sieben Tage. Die PostgreSQL-Verbindung verwendet TLS mit Hostname-Prüfung. Das private age-Schlüsselpaar bleibt beim Betreiber; GitHub erhält nur den öffentlichen Empfänger.

1. Als Datenbankeigentümer `psql -f database/operations/backup-role.sql` ausführen und dem Konto `nam_backup` lokal mit `\password nam_backup` ein Passwort geben. Künftige Tabellen brauchen explizite Leserechte und bei RLS eine Lesepolicy für diese Rolle.
2. In GitHub Actions `NAM_BACKUP_DATABASE_URL` als Secret mit der URL des Session-Poolers und der Backup-Rolle hinterlegen. Die URI hat keine Query-Parameter. `NAM_BACKUP_AGE_RECIPIENT` ist die öffentliche age-Adresse als Repository-Variable.
3. **Encrypted PostgreSQL backup** manuell starten, das Archiv herunterladen und mit dem privaten Schlüssel auf einem geschützten Rechner prüfen. Beispiel `age -d -i /sicherer/pfad/identity.txt nam-game.dump.age | pg_restore --list`. Danach `NAM_BACKUP_ENABLED=true` setzen. Supabase-Auth-Konten benötigen eine separate, vom Betreiber geschützte Sicherung.

## Straßenrouting und Immobilienkatalog

**Routing.** Valhalla verwendet denselben OSM-Straßengraphen für Fußverkehr, Fahrräder, Motorräder und Autos. Das optionale Compose-Paket startet das offizielle Valhalla-Image und baut den Graphen aus dem [OSM-Auszug für Niedersachsen von Geofabrik](https://download.geofabrik.de/europe/germany/niedersachsen.html). Der erste Aufbau benötigt je nach Auszug freien Speicher und Zeit. Der Dienst bleibt im Compose-Netz erreichbar. Die weitergeleitete Debug-Schnittstelle ist an die Loopback-Adresse gebunden.

```sh
export COMPOSE_FILE=infrastructure/docker-compose.yml:infrastructure/docker-compose.routing.yml
docker compose up -d
docker compose logs valhalla
curl -fsS http://127.0.0.1:8002/status
```

Der Spielserver im Compose-Verbund verwendet `http://valhalla:8002` automatisch. `VALHALLA_TILE_URLS` wählt einen anderen OSM-Auszug. Setze es auf einen leeren Wert und verwende `VALHALLA_DATA_DIR` mit absolutem Pfad, um eine vorbereitete lokale `.osm.pbf`-Datei einzubinden. Valhalla speichert PBF und Graph standardmäßig im Volume `valhalla_data`. Für einen neuen Datenstand ein separates Datenverzeichnis vorbereiten, mit `/status` und einer Route prüfen und dann umschalten. Die Quelldaten stammen von [OpenStreetMap-Mitwirkenden unter ODbL](https://www.openstreetmap.org/copyright). Der Workflow **Valhalla mit echten OSM-Daten** prüft Fuß- und Autorouten in Braunschweig mit einem Stadt-Extrakt von Overpass, der OSM-API oder einem zugeschnittenen Geofabrik-Auszug. **Live-Kartenanbieter** prüft die öffentlich erreichbaren Quellen unabhängig von der Sandbox.

Für einen separaten Online-Spielserver die Basis-URL ohne `/route` als `VALHALLA_URL` setzen. GitHub Pages ist statisch.

Selbsthosting auf einem vorhandenen Rechner verursacht keine API-Gebühren. Ein kostenloser VM-Tarif kommt bei genügend dauerhaftem Speicher und tatsächlich verfügbarem Kontingent ebenfalls infrage. Der kostenlose Render-Webdienst dient als Spielserver. Der Graphaufbau und das persistente Routing-Volume benötigen einen eigenen Host. Für den öffentlichen Betrieb müssen dessen Betreiberzugang und HTTPS-Endpunkt bereitstehen. Der Spielserver lädt das gebündelte Braunschweiger Gehwegenetz für Fußrouten in der abgedeckten Region. Ausschilderung, temporäre Sperren und nicht kartierte Wege bleiben Grenzen der OSM-Daten. Valhalla hat bei vorhandener Konfiguration Vorrang. Außerhalb der Abdeckung oder bei Ausfällen gibt es für Gehen und Rennen die ausdrücklich gekennzeichnete Luftlinienreise bis 25 km.

**Katalog.** Der verifizierte Braunschweig-Bestand liegt unter `apps/web/public/braunschweig.geojson`. Vite bündelt ihn für Browser und Android und nimmt ihn in den Offline-Cache auf. Der Online-Server verwendet dieselbe Datei standardmäßig. Ein eigener lokaler Katalog lässt sich über `PROPERTY_CATALOG_GEOJSON` bereitstellen. Für Browser und Android kann `NAM_PROPERTY_CATALOG_URL` beziehungsweise `VITE_PROPERTY_CATALOG_URL` auf eine gleichursprüngliche Datei zeigen.

Der Workflow **OSM-Katalog und Gehwegenetz Braunschweig** erzeugt einen datierten Bestand aus dem regionalen Geofabrik-Auszug und prüft die Abdeckung von Innenstadt, Weststadt, Heidberg, Östlichem Ringgebiet, Nordstadt und Bebelhof. Der Snapshot umfasst zusätzlich ausgewählte OSM-Entwicklungsflächen für virtuelle Grundstücke. Er stellt das Ergebnis als Workflow-Artefakt und im Branch `osm-braunschweig-snapshot` bereit. Ein eigener einmaliger Import aus einem erreichbaren Overpass-Dienst ist mit `npx tsx scripts/import-osm-properties.ts ./braunschweig.geojson` möglich. Der Katalog enthält OSM-Kennungen, Umrisse, Herkunft und Lizenz. Übernommene Gebäude bleiben mit ihrem beim Kauf gespeicherten Stand erhalten.

Der Online-Immobilienmarkt lädt beim Öffnen echte Gebäudeumrisse und geeignete als `greenfield` kartierte Flächen nach. Flächenangebote und Bauwerke sind rein virtuell. Dafür verwendet er `PROPERTY_OVERPASS_URL` oder den konfigurierten `OSM_OVERPASS_URL`. Ein leerer Wert deaktiviert die Nachladung. Der Dienst erhält eine gerasterte Region. Begrenzte Antworten teilen sich einen 24-Stunden-Speichercache. Erworbene Immobilien behalten ihre gespeicherte OSM-ID, Lage, Fläche und den ursprünglichen Kaufpreis. Für größere Installationen einen eigenen oder ausdrücklich für die Datenlast freigegebenen Overpass-Dienst verwenden.
