#!/usr/bin/env bash
# Bir veri adımını çalıştırır ve sonucunu veri alarmı için kaydeder (scripts/veri-durumu-bildir.mjs okur).
# Kullanım: bash scripts/veri-calistir.sh <ad> <komut...>
# VERI_BETIKLER dosyasına adı ekler; komut hata verirse bütün stderr'i VERI_HATALAR/<ad>.err'e kopyalar. Çıkış kodu
# komutunkidir: iş akışının kırmızı/yeşil davranışı değişmez. Ortam değişkenleri yoksa yalnız komutu çalıştırır.
set -u
ad=$1
shift
if [ -z "${VERI_BETIKLER:-}" ] || [ -z "${VERI_HATALAR:-}" ]; then exec "$@"; fi
mkdir -p "$VERI_HATALAR"
echo "$ad" >> "$VERI_BETIKLER"
err=$(mktemp)
"$@" 2>"$err"
kod=$?
cat "$err" >&2
if [ "$kod" -ne 0 ]; then cp "$err" "$VERI_HATALAR/$ad.err"; fi
rm -f "$err"
exit "$kod"
