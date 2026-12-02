#!/usr/bin/env bash
# TETRIS LUMINA — Linux Başlatıcı
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
URL="file://${DIR}/index.html"

echo "✦ TETRIS LUMINA başlatılıyor..."

if command -v xdg-open >/dev/null 2>&1; then
  xdg-open "$URL" >/dev/null 2>&1 &
elif command -v firefox >/dev/null 2>&1; then
  firefox "$URL" >/dev/null 2>&1 &
elif command -v google-chrome >/dev/null 2>&1; then
  google-chrome "$URL" >/dev/null 2>&1 &
elif command -v chromium >/dev/null 2>&1; then
  chromium "$URL" >/dev/null 2>&1 &
else
  echo "Tarayıcı otomatik bulunamadı. Şu dosyayı tarayıcınızda açın:"
  echo "  ${DIR}/index.html"
  exit 1
fi
