#!/usr/bin/env bash
set -euo pipefail

source_dir=${1:?candidate artifact directory required}
sha=${GITHUB_SHA:?candidate SHA required}
run_key=${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}
[[ $sha =~ ^[a-f0-9]{40}$ && $run_key =~ ^[0-9]+-[0-9]+$ ]]
[[ ${ECS_COMMAND_ID:?configured Cloud Assistant command required} =~ ^c-[a-z0-9]+$ ]]
test "${GITHUB_REPOSITORY:?}" = 'ZhiqiranAI/zhiqiran'
test "${GITHUB_REF:?}" = refs/heads/main

region=cn-shanghai
instance=i-uf6i1vsrq19akrpa10el
prefix=oss://zhiqiranxyz/platform-delivery/ecs-development
release="$prefix/releases/$sha/$run_key"
oss=(aliyun oss cp --region "$region" --endpoint "oss-$region.aliyuncs.com" --sign-version v4 --force)
ecs=(aliyun --region "$region" ecs)
manifest="$source_dir/manifest.json"
jq -e --arg sha "$sha" '.version == 2 and .candidateSha == $sha and .platform == "linux/amd64"
  and .wwwToolOrigin == "https://tool-dev.zhiqiran.xyz"
  and .wwwAuthOrigin == "https://auth-dev.zhiqiran.xyz"
  and .wwwLearnOrigin == "https://learn-dev.zhiqiran.xyz"' "$manifest" >/dev/null
archive_digest=$(jq -er '.imageArchiveSha256 | select(test("^[a-f0-9]{64}$"))' "$manifest")
printf '%s  %s\n' "$archive_digest" "$source_dir/images.tar.gz" | sha256sum --check --status
manifest_digest=$(sha256sum "$manifest" | cut -d ' ' -f1)

check_head() {
  test "$(gh api repos/ZhiqiranAI/zhiqiran/git/ref/heads/main --jq .object.sha)" = "$sha"
}
check_head
# Transfer one large archive across regions with bounded multipart concurrency.
"${oss[@]}" "$source_dir/images.tar.gz" "$release/images.tar.gz" \
  --parallel 32 --part-size 5242880
"${oss[@]}" "$manifest" "$release/manifest.json"
check_head
pointer=$(mktemp)
trap 'rm -f "$pointer"' EXIT
jq -n --arg sha "$sha" --arg run "$run_key" --arg digest "$manifest_digest" \
  '{candidateSha:$sha, runKey:$run, manifestSha256:$digest}' > "$pointer"
"${oss[@]}" "$pointer" "$prefix/desired.json"

invoke=$("${ecs[@]}" InvokeCommand --RegionId "$region" --CommandId "$ECS_COMMAND_ID" \
  --InstanceId.1 "$instance" --ClientToken "zhiqiran-$run_key" | jq -er .InvokeId)
printf 'Cloud Assistant %s for %s\n' "$invoke" "$sha"
for attempt in {1..60}; do
  result=$("${ecs[@]}" DescribeInvocationResults --RegionId "$region" --InvokeId "$invoke" \
    --CommandId "$ECS_COMMAND_ID" --InstanceId "$instance" \
    | jq -c --arg id "$instance" '.Invocation.InvocationResults.InvocationResult[]? | select(.InstanceId == $id)')
  status=$(jq -r '.InvocationStatus' <<< "$result")
  case "$status" in
    Success)
      test "$(jq -r .ExitCode <<< "$result")" = 0
      output=$(jq -r '.Output // ""' <<< "$result" | base64 --decode)
      printf '%s\n' "$output" | grep -Fxq "ZHIQIRAN_DEPLOYED=$sha"
      printf 'ECS deployment verified for %s\n' "$sha"
      exit 0 ;;
    Failed|Stopped|Timeout|Invalid|Terminated)
      printf 'ECS invocation ended with %s\n' "$status" >&2
      exit 1 ;;
  esac
  sleep 10
done
printf 'ECS invocation outcome unknown: %s\n' "$invoke" >&2
exit 1
