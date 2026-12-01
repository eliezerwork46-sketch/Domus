#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "[Domus] Node.js no está instalado aún en CachyOS. Instalando nodejs y npm vía pacman..."
  sudo pacman -S --needed nodejs npm
fi

if [ ! -f .env.local ]; then
  cp .env.example .env.local
  echo "[Domus] Se creó .env.local a partir de .env.example."
fi

echo "[Domus] Instalando dependencias Next.js 15 + Drizzle + Visx + Vitest..."
npm install

echo "[Domus] Ejecutando suite de pruebas Vitest..."
npm test

echo "[Domus] Iniciando servidor Next.js en http://localhost:3000 ..."
npm run dev
