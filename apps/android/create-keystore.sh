#!/usr/bin/env bash
# Erzeugt einmalig den dauerhaften Android-Signierschlüssel LOKAL und gibt die drei Werte für GitHub aus.
# Die Datei newagemmo-release.p12 und das Passwort gehören in eine geschützte Sicherung – niemals ins Repository.
set -euo pipefail
command -v keytool >/dev/null || { echo "keytool fehlt (JDK 17 installieren)." >&2; exit 1; }
out="${1:-newagemmo-release.p12}"
[[ -e "$out" ]] && { echo "$out existiert bereits – nichts überschrieben." >&2; exit 1; }
umask 077
pass="$(head -c 24 /dev/urandom | base64 | tr -d '=+/' | cut -c1-24)"
keytool -genkeypair -alias newagemmo -keyalg RSA -keysize 3072 -validity 10000 -storetype PKCS12 \
  -keystore "$out" -storepass "$pass" -keypass "$pass" -dname "CN=NewAgeMMO, O=NewAgeMMO, C=DE"
fp="$(keytool -exportcert -alias newagemmo -keystore "$out" -storepass "$pass" | sha256sum | cut -d' ' -f1)"
cat <<TXT

Fertig: $out (SICHERN, nicht committen).
GitHub → Settings → Secrets and variables → Actions:
  Secret   NAM_ANDROID_KEYSTORE_PASSWORD = $pass
  Secret   NAM_ANDROID_KEYSTORE_B64      = (Inhalt von: base64 -w0 "$out")
  Variable NAM_ANDROID_CERT_SHA256       = $fp
Danach „Release (APK + PWA)“ neu starten (Actions → Run workflow).
TXT
