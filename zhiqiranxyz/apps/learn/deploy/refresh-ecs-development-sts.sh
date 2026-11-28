#!/usr/bin/env bash
set -euo pipefail
umask 077

root=/srv/zhiqiran
directory=/run/zhiqiran/learn-oss
file="$directory/sts.json"
role=acs:ram::1786229472300889:role/zhiqiran-learn-ecs-development
session=learn-ecs-development

test "$(id -u)" = 0
if ! test -e /run/zhiqiran; then install -d -m 0700 -o root -g root /run/zhiqiran; fi
test -d /run/zhiqiran && test ! -L /run/zhiqiran
test "$(stat -c '%u:%a' /run/zhiqiran)" = 0:700
if ! test -e "$directory"; then install -d -m 0750 -o root -g 1000 "$directory"; fi
test -d "$directory" && test ! -L "$directory"
test "$(stat -c '%u:%g:%a' "$directory")" = 0:1000:750
test ! -L "$file"

exec 9>"$directory/.lock"
flock 9
temporary=$(mktemp "$directory/.sts.XXXXXX")
trap 'rm -f -- "$temporary"' EXIT

aliyun --config-path "$root/.aliyun/config.json" --profile zhiqiran-ecs-artifacts \
  sts AssumeRole --RegionId cn-shanghai --endpoint sts-vpc.cn-shanghai.aliyuncs.com \
  --RoleArn "$role" --RoleSessionName "$session" --DurationSeconds 900 > "$temporary"
python3 - "$temporary" "$role/$session" <<'PY'
from datetime import datetime, timezone
import json, sys

with open(sys.argv[1]) as file:
    response = json.load(file)
credentials = response['Credentials']
expiration = datetime.strptime(credentials['Expiration'], '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=timezone.utc)
if response['AssumedRoleUser']['Arn'] != sys.argv[2] or not 60 < (expiration - datetime.now(timezone.utc)).total_seconds() <= 3600:
    raise SystemExit('STS_SESSION_INVALID')
if not all(credentials.get(key) for key in ('AccessKeyId', 'AccessKeySecret', 'SecurityToken')):
    raise SystemExit('STS_FIELDS_MISSING')
print(json.dumps({'requestId': response['RequestId'], 'expiresAt': credentials['Expiration']}))
PY
chgrp 1000 "$temporary"
chmod 0640 "$temporary"
mv -fT -- "$temporary" "$file"
