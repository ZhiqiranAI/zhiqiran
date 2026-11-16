#!/usr/bin/env bash
set -euo pipefail

review_dir="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$review_dir" rev-parse --show-toplevel)"
candidate=ce623fce59da81e77258177a8eb7c86d59b92095
cd "$repo"
test "$(git rev-parse HEAD)" = "$candidate"
git diff --quiet HEAD -- zhiqiranxyz/apps/learn
app="$repo/zhiqiranxyz/apps/learn"
scratch="$(mktemp -d)"
probe="$app/tests/l2-g-f-attempt-03-local-probe.test.ts"
test ! -e "$probe"
trap 'rm -f "$probe"; rm -rf "$scratch"' EXIT
git show "${candidate}^:zhiqiranxyz/apps/learn/db/initialization/permissions.sql" > "$scratch/previous-permissions.sql"
cp "$review_dir/sql-role-probe.test.ts" "$probe"
export LEARN_GF_PREVIOUS_PERMISSIONS="$scratch/previous-permissions.sql"

cd "$app"
runner="$(node -p 'require.resolve("vitest/package.json").replace("package.json","vitest.mjs")')"
node --import ./scripts/fixture-guard.mjs "$runner" run --config vitest.config.ts \
  tests/l2-g-f-attempt-03-local-probe.test.ts "$@"
