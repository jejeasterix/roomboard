#!/usr/bin/env bash
# OG92 : fabrique les classeurs d'essai de crates/roomboard-formats/tests/fixtures.
# tableur.xlsx est écrit par le test Rust (aucun fichier téléchargé) ; tableur.xls et tableur.ods en sont des
# conversions locales par LibreOffice (outil de fabrication seulement : RoomBoard ne l'utilise pas pour les lire).
set -euo pipefail
cd "$(dirname "$0")/../.."
dir=crates/roomboard-formats/tests/fixtures
ROOMBOARD_REGENERER_FIXTURES=1 cargo test -q -p roomboard-formats --lib tableur_fixtures >/dev/null 2>&1 || true
test -s "$dir/tableur.xlsx"
tmp=$(mktemp -d)
trap 'rm -r -- "$tmp"' EXIT
for ext in xls ods; do
  soffice -env:UserInstallation="file://$tmp/profil" --headless --convert-to "$ext" --outdir "$tmp" "$dir/tableur.xlsx" >/dev/null
  mv -- "$tmp/tableur.$ext" "$dir/tableur.$ext"
done
ls -l "$dir"/tableur.*
