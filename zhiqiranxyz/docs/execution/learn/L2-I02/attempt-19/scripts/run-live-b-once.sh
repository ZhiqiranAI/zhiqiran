#!/bin/bash
set -euo pipefail
umask 077

d=@TARGET_DIR@
r=@ATTEMPT_DIR@
approval="$r/admission/b-only-requeue-approval.json"

# The packet generator inserts digest, candidate and effective-window checks above.
test ! -e "$r/rollback-switch-b-r3-progress.json"
test ! -e "$d/i0203-rollback-run-r3-invoke.json"
mkdir -m 700 "$r/one-shot-claimed"
bash "$d/ecs.sh" run i0203-b-r3-preflight "$r/ecs-packet-readback.sh" 40 14
node "$r/check-baseline.mjs" "$d/i0203-b-r3-preflight-output.log"
node "$r/quota.mjs" check > "$r/quota-before.json"
jq -e '.active == 0 and ((.prior.daily_budget | tonumber) == 1) and
  .prior.tool_success == 1 and .prior.tool_attempts == 1' "$r/quota-before.json" >/dev/null

engine_started=0
finish() {
  local status=$? quota_rc=1 engine_rc=0 attempt
  trap - EXIT
  if [[ "$engine_started" == 1 ]]; then
    node "$r/rollback-local-r3.mjs" restore-a > "$r/engine-after.json" || engine_rc=$?
  fi
  # A rejected start can leave a queued parent. Allow its existing deadline
  # to settle while retrying only baseline restoration.
  for ((attempt=0;attempt<16;attempt++)); do
    if node "$r/quota.mjs" close > "$r/quota-after.tmp"; then
      mv "$r/quota-after.tmp" "$r/quota-after.json"
      quota_rc=0
      break
    fi
    sleep 8
  done
  if (( engine_rc != 0 || quota_rc != 0 )); then
    printf 'BASELINE_RESTORE_FAILED engine=%s quota=%s original_exit=%s\n' "$engine_rc" "$quota_rc" "$status" >&2
    status=1
  fi
  exit "$status"
}
node @PACKER@ verify @CHECKOUT@ "$r" "$packet"
trap finish EXIT
trap 'exit 143' INT TERM HUP
node "$r/quota.mjs" open > "$r/quota-open.json"
node "$r/quota.mjs" arm 0 > "$r/quota-arm.json"
engine_started=1
node "$r/rollback-local-r3.mjs" switch-b-r3 > "$r/switch.log"
bash "$d/ecs.sh" run i0203-rollback-run-r3 "$r/ecs-rollback-run-r2.sh" 110 38
node "$r/rollback-local-r3.mjs" observe-b-r3 > "$r/observe.log"
