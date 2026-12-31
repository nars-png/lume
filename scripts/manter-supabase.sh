#!/usr/bin/env bash
# Faz uma consulta mínima à tabela do Lume. Ver .github/workflows/manter-supabase.yml.
set -uo pipefail
cd "$(dirname "$0")/.."
ler() { grep "^$1=" .env.production | cut -d= -f2-; }
url=${SUPABASE_URL:-$(ler VITE_SUPABASE_URL)}
chave=$(ler VITE_SUPABASE_ANON_KEY)
corpo=$(mktemp)
status=$(curl -sS -m 30 --retry 3 --retry-delay "${ESPERA:-20}" --retry-all-errors -o "$corpo" -w '%{http_code}' \
  -H "apikey: $chave" "$url/rest/v1/lume_state?select=user_id&limit=1")
# 42501 = o banco respondeu que a chave pública não pode ler a tabela; também conta como consulta
if [ "$status" = 200 ] || grep -q 42501 "$corpo"; then
  echo "Supabase ativo (HTTP $status)."
else
  echo "::error::O Supabase não respondeu (HTTP $status). Veja em supabase.com se o projeto está pausado e toque em Resume project."
  head -c 500 "$corpo"
  exit 1
fi
