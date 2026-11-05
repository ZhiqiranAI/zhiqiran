#!/bin/sh
set -eu
here=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
python3 "$here/audit.py" >/dev/null
workspace=$(CDPATH= cd -- "$here/../../../../.." && pwd)
output="$workspace/apps/learn/.artifacts/l2-g-f-rereview"
mkdir -p "$output"
cd "$workspace/apps/learn"

run_learn() {
  env -i HOME="$HOME" PATH="$PATH" LEARN_ADAPTER_MODE=fixture LEARN_LOCAL_FIXTURE=1 \
    NODE_OPTIONS="--import=$PWD/scripts/fixture-guard.mjs" \
    node node_modules/vitest/vitest.mjs run --config vitest.config.ts "$@"
}
run_probe() (
  probe=tests/l2-g-f-$2.test.ts
  test ! -e "$probe"
  trap 'rm -f "$probe"' EXIT
  cp "$1" "$probe"
  run_learn "$probe" --reporter=default --reporter=json --outputFile="$output/$2.json" > "$output/$2.log" 2>&1
)

run_probe "$here/../attempt-01/adp-goal-probe.test.ts" original-probe
run_probe "$here/sql-role-probe.test.ts" sql-role-probe
run_learn tests/first-batch.test.ts tests/tool-evidence.test.ts tests/question-bank.test.ts tests/first-retests.test.ts \
  --testNamePattern 'L20801-|L20802-|F0503-(IDENTITY|RESTORE|PENDING)|L20603-REVOKE' \
  --reporter=json --outputFile="$output/learn-targeted.json" > "$output/learn-targeted.log" 2>&1

cd "$workspace/apps/tool"
env -i HOME="$HOME" PATH="$PATH" TOOL_ADAPTER_MODE=fixture TOOL_LOCAL_FIXTURE=1 \
  NODE_OPTIONS="--import=$PWD/scripts/fixture-guard.mjs" \
  node node_modules/vitest/vitest.mjs run --config vitest.config.ts \
  tests/framework.test.ts tests/document-qa.test.ts tests/comparison.test.ts tests/control.test.ts \
  --testNamePattern 'F0901-OWNER|F0401-RUN|F0402-(CANCEL|COURSE)|F0403-(QUOTA|SHARED)|F1102-LATE|L20801-TOOL-ORDER' \
  --reporter=json --outputFile="$output/tool-targeted.json" > "$output/tool-targeted.log" 2>&1
