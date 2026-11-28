#!/usr/bin/env bash
set -euo pipefail

destination=${1:?candidate output directory required}
sha=${GITHUB_SHA:?candidate SHA required}
[[ $sha =~ ^[a-f0-9]{40}$ && $(git rev-parse HEAD) == "$sha" ]]
test -z "$(git status --porcelain)"
test ! -e "$destination"

for base in "$NODE_BASE" "$TOOL_NODE_BASE" "$CONVERTER_BASE"; do
  [[ $base =~ ^docker\.io/library/[a-z0-9:/._-]+@sha256:[a-f0-9]{64}$ ]]
done

tool_origin=${WWW_TOOL_ORIGIN:-https://tool.zhiqiran.xyz}
node -e 'const s=process.argv[1]; const u=new URL(s); if(u.protocol!=="https:" || u.origin!==s) throw Error("invalid WWW Tool origin")' "$tool_origin"
auth_origin=
learn_origin=
if [[ $tool_origin == https://tool-dev.zhiqiran.xyz ]]; then
  auth_origin=https://auth-dev.zhiqiran.xyz
  learn_origin=https://learn-dev.zhiqiran.xyz
fi

learn=zhiqiranxyz/apps/learn/deploy
tool=zhiqiranxyz/apps/tool/deploy
prefix=zhiqiranxyz-ecs-candidate
build() {
  local unit=$1
  shift
  docker build --platform linux/amd64 \
    --label "org.opencontainers.image.revision=$sha" \
    --tag "$prefix/$unit:$sha" "$@"
}

build learn --build-arg "NODE_BASE=$NODE_BASE" --file "$learn/Dockerfile" .
build www --build-arg "NODE_BASE=$NODE_BASE" --build-arg "WWW_TOOL_ORIGIN=$tool_origin" \
  --build-arg "WWW_AUTH_ORIGIN=$auth_origin" --build-arg "WWW_LEARN_ORIGIN=$learn_origin" \
  --target www --file "$learn/Dockerfile" .
build auth --build-arg "NODE_BASE=$NODE_BASE" --target auth --file "$learn/Dockerfile" .
build converter --build-arg "CONVERTER_BASE=$CONVERTER_BASE" --file "$learn/Converter.Dockerfile" .
for unit in tool-web tool-worker; do
  build "$unit" --build-arg "TOOL_NODE_BASE=$TOOL_NODE_BASE" --build-context workspace=. \
    --target "$unit" --file "$tool/Dockerfile" zhiqiranxyz
done

mkdir -p "$(dirname "$destination")"
staging=$(mktemp -d "$(dirname "$destination")/.ecs-candidate.XXXXXX")
trap 'rm -rf -- "$staging"' EXIT
images=()
for unit in learn www auth converter tool-web tool-worker; do
  image="$prefix/$unit:$sha"
  images+=("$image")
  docker image inspect --format '{{json .}}' "$image"
done > "$staging/images.jsonl"
docker image save "${images[@]}" | gzip -n > "$staging/images.tar.gz"

node --input-type=module - "$sha" "$tool_origin" "$auth_origin" "$learn_origin" "$staging" <<'JS'
import { createHash } from 'node:crypto';
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const [sha, wwwToolOrigin, wwwAuthOrigin, wwwLearnOrigin, directory] = process.argv.slice(2);
const hash = createHash('sha256');
for await (const chunk of createReadStream(directory + '/images.tar.gz')) hash.update(chunk);
const images = readFileSync(directory + '/images.jsonl', 'utf8').trim().split('\n').map(line => {
  const image = JSON.parse(line);
  if (image.Os !== 'linux' || image.Architecture !== 'amd64' ||
      image.Config?.Labels?.['org.opencontainers.image.revision'] !== sha ||
      !/^sha256:[a-f0-9]{64}$/.test(image.Id)) throw Error('IMAGE_IDENTITY_MISMATCH');
  return { tag: image.RepoTags[0], imageId: image.Id };
});
const sql = execFileSync('git', ['ls-files', '-z', '--',
  'zhiqiranxyz/apps/learn/db/initialization/*.sql', 'zhiqiranxyz/apps/tool/db/forward/*.sql',
  'zhiqiranxyz/packages/ai-execution/db/*.sql', 'zhiqiranxyz/apps/api/scripts/auth/sql/*.sql',
  'zhiqiran-shared/packages/db-schema/initialization/0001_core_extensions_and_functions.sql',
  'zhiqiran-shared/packages/db-schema/initialization/0002_core_user_profiles.sql',
  'zhiqiran-shared/packages/db-schema/initialization/0015_core_auth_sso_foundation.sql',
  'zhiqiran-shared/packages/db-schema/initialization/0015_core_auth_gateway_sessions.sql',
], { encoding: 'utf8' }).split('\0').filter(Boolean);
if (!sql.length) throw Error('SQL_INPUTS_MISSING');
const sqlInputsSha256 = createHash('sha256').update(sql.map(file =>
  createHash('sha256').update(readFileSync(file)).digest('hex') + '  ' + file + '\n').join('')).digest('hex');
writeFileSync(directory + '/manifest.json', JSON.stringify({
  version: 2, candidateSha: sha, platform: 'linux/amd64', wwwToolOrigin, wwwAuthOrigin, wwwLearnOrigin,
  imageArchiveSha256: hash.digest('hex'), sqlInputsSha256, images,
  baseImages: { learnWwwAndAuth: process.env.NODE_BASE, tool: process.env.TOOL_NODE_BASE, converter: process.env.CONVERTER_BASE },
}, null, 2) + '\n');
JS
rm "$staging/images.jsonl"
mv "$staging" "$destination"
