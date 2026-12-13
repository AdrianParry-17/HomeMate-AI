#!/usr/bin/env bash
# Load one or more seed variants into the LOCAL Supabase database.
# Usage (from src/):  supabase db reset && supabase/scripts/load-variant.sh seed_b seed_d
# Never point this at a cloud project: the seeds contain test accounts.
set -euo pipefail

dir="$(cd "$(dirname "$0")/../seeds/variants" && pwd)"
project_id="${SUPABASE_PROJECT_ID:-src}"          # "project_id" in supabase/config.jsonc
container="supabase_db_${project_id}"

if (( $# == 0 )); then
  echo "usage: $0 <variant>...   available: $(cd "$dir" && ls *.sql | sed 's/\.sql$//' | tr '\n' ' ')" >&2
  exit 1
fi

for variant in "$@"; do
  file="$dir/${variant%.sql}.sql"
  [[ -f "$file" ]] || { echo "unknown variant: $variant" >&2; exit 1; }
  echo "Loading $variant"
  docker exec -i "$container" psql -X -q -U postgres -v ON_ERROR_STOP=1 -1 < "$file"
done
