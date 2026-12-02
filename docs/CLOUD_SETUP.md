# Cloud-Konten (Supabase, kostenloser Tarif)

Optional. Ohne Cloud läuft alles wie bisher als lokaler Gast (IndexedDB im Browser). Mit Cloud-Konto werden Charaktere
(Inventar, Ausrüstung, Quests, Pets, Reittiere, Berufe, Erfolge, Gold, Immobilien/Haus) je Charakter mit Versionsnummer
zwischen Geräten abgeglichen. Offline wird lokal weitergespielt; der Abgleich holt beim nächsten Start/Online-Ereignis nach
(Takt 60 s, beim Verbergen der App, nach Anmeldung/Charakterwechsel; bei Fehlern mit Backoff).

## Einrichtung (einmalig, ca. 10 Minuten, kostenlos)
1. Auf <https://supabase.com> ein kostenloses Projekt anlegen (Region EU).
2. **SQL Editor** → Inhalt von `database/supabase/migrations/20261203000000_cloud_saves.sql` einfügen → *Run*.
3. **Authentication → Providers → Email**: „Confirm email“ aktiviert lassen (E-Mail-Verifizierung).
   **Authentication → URL Configuration**: *Site URL* = `https://neogoku.github.io/NewAgeMMO/` und dieselbe Adresse unter *Redirect URLs* (Bestätigungs- und Passwort-Links). Für die Android-App zusätzlich die App-URL eintragen, falls verwendet.
4. **Project Settings → API**: *Project URL* und den **öffentlichen `anon`-Schlüssel** kopieren. **Niemals** den `service_role`-Schlüssel verwenden – die App lehnt ihn ab.
5. GitHub → Repository → *Settings → Secrets and variables → Actions → **Variables***: `NAM_SUPABASE_URL` und `NAM_SUPABASE_ANON_KEY` anlegen (der anon-Schlüssel ist öffentlich und durch Row Level Security geschützt; er gehört deshalb in *Variables*, nicht in Secrets). Danach Pages/Release neu laufen lassen.
   Alternativ kann jeder Spieler URL und anon-Schlüssel im Menü „☁ Cloud-Konto“ eintragen (lokal gespeichert).

## Sicherheitsmodell
- Row Level Security: Jeder Nutzer sieht/ändert nur Zeilen mit `user_id = auth.uid()`. Direktes INSERT/UPDATE ist entzogen; Schreiben nur über `cloud_push_character` (SECURITY INVOKER, prüft Version `rev`).
- Konflikterkennung: Push mit `base_rev` ≠ aktueller `rev` → Konflikt, nichts wird überschrieben; der Spieler wählt „Diesen Stand behalten“ oder „Cloud-Stand laden“.
- Duplikatschutz: Primärschlüssel (`user_id`, `char_id`), Prüfsumme (SHA-256), gleiche Prüfsumme + Version = keine neue Version. Limit 12 Charaktere und 1 MB je Charakter.
- Passwörter werden nur per HTTPS an Supabase gesendet (gehasht dort); im Spiel/Repository wird nichts gespeichert. Die Sitzung (Zugriffs-/Refresh-Token) liegt im lokalen Speicher des Geräts.
- Das lokale Solo-Konto, das ein Cloud-Konto auf einem Gerät nutzt, hat zufällige Zugangsdaten nur auf diesem Gerät. Cloud-Daten werden vor der Übernahme serverseitig (im lokalen Spielkern) gegen dieselben Regeln wie Sicherungsdateien geprüft.
- Mehrspieler: `cloud_profiles` ist vorbereitet (noch keine Funktion, kein Hosting).

## Bedienung
- Titelbild → **☁ Cloud-Konto**: Registrieren (Bestätigungsmail), Anmelden, Passwort vergessen. Auf einem neuen Gerät wird automatisch ein lokales Konto angelegt und die Charaktere werden aus der Cloud geladen.
- Vorhandener lokaler Spielstand: Zuerst normal anmelden, dann in der Charakterauswahl **☁ Cloud-Konto** → Anmelden: alle lokalen Charaktere werden hochgeladen, lokal bleibt alles erhalten.
- Gast-Modus bleibt unverändert; ohne Cloud-Anmeldung wird nichts übertragen.
- Löschen eines Charakters wirkt nur lokal; die Cloud-Kopie erscheint unter „Nur in der Cloud“ und kann wiederhergestellt oder dort gelöscht werden.
