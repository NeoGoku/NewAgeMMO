#!/usr/bin/env bash
# Run once on a trusted operator machine. Keep both files in protected backups.
set -euo pipefail
command -v keytool >/dev/null || { echo "keytool fehlt (JDK 17 installieren)." >&2; exit 1; }
out="${1:-newagemmo-release.p12}"
password_file="$out.password"
if [[ -e "$out" || -L "$out" || -e "$password_file" || -L "$password_file" ]]; then
  echo "Schlüssel- oder Passwortdatei existiert bereits." >&2
  exit 1
fi
umask 077
set -o noclobber
openssl rand -base64 24 > "$password_file"
keytool -genkeypair -alias newagemmo -keyalg RSA -keysize 3072 -validity 10000 -storetype PKCS12 \
  -keystore "$out" -storepass:file "$password_file" -keypass:file "$password_file" -dname "CN=NewAgeMMO, O=NewAgeMMO, C=DE"
fingerprint="$(keytool -exportcert -alias newagemmo -keystore "$out" -storepass:file "$password_file" | sha256sum | cut -d' ' -f1)"
printf 'Zertifikat SHA-256: %s\nSchlüssel und Passwort separat sichern.\n' "$fingerprint"
