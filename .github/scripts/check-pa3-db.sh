#!/usr/bin/env bash
set -euo pipefail
export LC_ALL=C
: "${POSTGRES_CONTAINER:?Use the disposable PostgreSQL service container}"
psql_ci() {
  docker exec -i "$POSTGRES_CONTAINER" psql -X -U postgres -d homemate_ci -v ON_ERROR_STOP=1 "$@"
}

# Emulate Supabase Auth only in the disposable PostgreSQL service.
# Apply the deployed migrations, not the design snapshot or the app seed.
tests=docs/design/data/tests
psql_ci < "$tests/00_supabase_shim.sql"
shopt -s nullglob
migrations=(src/supabase/migrations/*.sql)
if (( ${#migrations[@]} == 0 )); then
  echo '::error::No Supabase migrations were found.'
  exit 1
fi
for migration in "${migrations[@]}"; do
  printf 'Applying %s\n' "$migration"
  psql_ci < "$migration"
done

log=$(mktemp)
trap 'rm -f "$log"' EXIT
psql_ci -A -t < "$tests/10_verify_design.sql" | tee "$log"
passes=$(awk '/^PASS  / { n++ } END { print n+0 }' "$log")
if [[ "$passes" != 47 ]]; then
  echo "::error::Expected 47 PA3 check results, got $passes."
  exit 1
fi
echo "PA3: $passes/47 checks passed against the migrated database."
if [[ -n "${GITHUB_STEP_SUMMARY:-}" ]]; then
  printf '### Database: %s/47 PA3 checks passed\n' "$passes" >> "$GITHUB_STEP_SUMMARY"
fi
