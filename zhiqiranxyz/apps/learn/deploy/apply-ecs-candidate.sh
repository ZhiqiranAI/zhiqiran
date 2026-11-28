#!/usr/bin/env bash
set -euo pipefail
umask 077

root=/srv/zhiqiran
shared="$root/shared"
prefix=oss://zhiqiranxyz/platform-delivery/ecs-development
oss=(aliyun --config-path "$root/.aliyun/config.json" --profile zhiqiran-ecs-artifacts oss cp --region cn-shanghai --endpoint oss-cn-shanghai-internal.aliyuncs.com --sign-version v4 --force)

missing=0
for command in aliyun docker flock python3; do
  if ! command -v "$command" >/dev/null; then
    printf 'MISSING_COMMAND=%s\n' "$command" >&2
    missing=1
  fi
done
for name in compose.yaml runtime.env approved-sql.sha256 www-tool-origin smoke.sh; do
  file="$shared/$name"
  if ! test -f "$file" || test -L "$file" || ! test "$(stat -c %u "$file")" = 0 ||
    (( (8#$(stat -c %a "$file") & 0022) != 0 )); then
    printf 'MISSING_ROOT_CONTROLLED_CONFIG=%s\n' "$name" >&2
    missing=1
  fi
done
test "$missing" -eq 0
test -x "$shared/smoke.sh"
docker compose version >/dev/null
docker info --format '{{.ServerVersion}}' >/dev/null
if [[ ${1:-} == --check ]]; then
  printf 'ECS release command prerequisites present\n'
  exit 0
fi
test "$#" -eq 0

mkdir -p "$root/deployment-state"
state="$root/deployment-state"
exec 9>"$state/lock"
flock -n 9
if test -e "$state/pending.json"; then
  echo 'An earlier deployment requires reconciliation' >&2
  exit 1
fi
work=$(mktemp -d "$state/.release.XXXXXX")
trap 'rm -rf -- "$work"' EXIT
"${oss[@]}" "$prefix/desired.json" "$work/desired.json"
read -r sha run_key manifest_digest < <(python3 - "$work/desired.json" <<'PY'
import json, re, sys
with open(sys.argv[1]) as file:
    data = json.load(file)
patterns = (('candidateSha', r'[a-f0-9]{40}'), ('runKey', r'[0-9]+-[0-9]+'), ('manifestSha256', r'[a-f0-9]{64}'))
assert set(data) == {key for key, _ in patterns}
assert all(re.fullmatch(pattern, data[key]) for key, pattern in patterns)
print(*(data[key] for key, _ in patterns))
PY
)
if test -f "$state/current.json" && cmp -s "$work/desired.json" "$state/current.json"; then
  "$shared/smoke.sh" "$sha"
  printf 'ZHIQIRAN_DEPLOYED=%s\n' "$sha"
  exit 0
fi
release="$prefix/releases/$sha/$run_key"
"${oss[@]}" "$release/manifest.json" "$work/manifest.json"
printf '%s  %s\n' "$manifest_digest" "$work/manifest.json" | sha256sum --check --status
archive_digest=$(python3 - "$work" "$shared" "$sha" <<'PY'
import json, pathlib, re, sys
work, shared = map(pathlib.Path, sys.argv[1:3])
sha = sys.argv[3]
manifest = json.loads((work / 'manifest.json').read_text())
assert manifest['version'] == 2 and manifest['candidateSha'] == sha and manifest['platform'] == 'linux/amd64'
assert manifest['sqlInputsSha256'] == (shared / 'approved-sql.sha256').read_text().strip()
assert manifest['wwwToolOrigin'] == (shared / 'www-tool-origin').read_text().strip()
assert manifest['wwwAuthOrigin'] == 'https://auth-dev.zhiqiran.xyz'
assert manifest['wwwLearnOrigin'] == 'https://learn-dev.zhiqiran.xyz'
digest = manifest['imageArchiveSha256']
assert re.fullmatch(r'[a-f0-9]{64}', digest)
images = {record['tag']: record['imageId'] for record in manifest['images']}
assert len(manifest['images']) == len(images) == 6
with (work / 'images.env').open('w') as env, (work / 'images.tsv').open('w') as tsv:
    for unit in ('learn', 'www', 'auth', 'converter', 'tool-web', 'tool-worker'):
        tag = 'zhiqiranxyz-ecs-candidate/{}:{}'.format(unit, sha)
        image_id = images[tag]
        assert re.fullmatch(r'sha256:[a-f0-9]{64}', image_id)
        env.write('ZHIQIRAN_{}_IMAGE={}\n'.format(unit.upper().replace('-', '_'), tag))
        if unit == 'converter':
            env.write('ZHIQIRAN_CONVERTER_IMAGE_ID={}\n'.format(image_id))
        tsv.write('{}\t{}\n'.format(tag, image_id))
print(digest)
PY
)
"${oss[@]}" "$release/images.tar.gz" "$work/images.tar.gz"
printf '%s  %s\n' "$archive_digest" "$work/images.tar.gz" | sha256sum --check --status
docker load --input "$work/images.tar.gz"
while IFS=$'\t' read -r tag expected; do
  test "$(docker image inspect --format '{{.Id}}' "$tag")" = "$expected"
done < "$work/images.tsv"

cp "$work/desired.json" "$state/pending.json"
env -i PATH=/usr/local/bin:/usr/bin:/bin HOME=/root docker compose \
  --project-name zhiqiranxyz --project-directory "$shared" -f "$shared/compose.yaml" \
  --env-file "$shared/runtime.env" --env-file "$work/images.env" \
  up -d --no-build --pull never --wait --wait-timeout 120
"$shared/smoke.sh" "$sha"
mv "$state/pending.json" "$state/current.json"
printf 'ZHIQIRAN_DEPLOYED=%s\n' "$sha"
