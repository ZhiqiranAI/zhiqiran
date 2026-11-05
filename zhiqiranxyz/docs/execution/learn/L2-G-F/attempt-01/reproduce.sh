#!/bin/sh
# The expected result on candidate 3158131 is one failing closure test.
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
python3 "$here/audit.py" >/dev/null
cd "$here/../../../../../apps/learn"
probe=tests/l2-g-f-adp-goal-probe.test.ts
if [ -e "$probe" ]; then
  echo "Probe destination already exists" >&2
  exit 2
fi
trap 'rm -f "$probe"' EXIT
cp "$here/adp-goal-probe.test.ts" "$probe"
env -i HOME="$HOME" PATH="$PATH" LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 \
  NODE_OPTIONS="--import=$PWD/scripts/fixture-guard.mjs" \
  node node_modules/vitest/vitest.mjs run --config vitest.config.ts "$probe"
