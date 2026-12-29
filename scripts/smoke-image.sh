#!/usr/bin/env bash
set -euo pipefail
image=${1:?Usage: bash scripts/smoke-image.sh IMAGE}
name="plinth-smoke-$$"
cleanup() { docker rm -f "$name" >/dev/null 2>&1 || true; }
trap cleanup EXIT
docker run -d --name "$name" --read-only --tmpfs /tmp:rw,noexec,nosuid,size=32m --cap-drop ALL --security-opt no-new-privileges:true -p 127.0.0.1::8080 "$image" >/dev/null
for ((i=0; i<40; i++)); do
  status=$(docker inspect --format '{{.State.Health.Status}}' "$name")
  [[ $status != healthy ]] || break
  sleep 1
done
[[ $status == healthy ]] || { docker logs "$name"; exit 1; }
port=$(docker port "$name" 8080/tcp | cut -d: -f2)
url="http://127.0.0.1:$port"
html=$(curl -fsS "$url/")
[[ $html == *'<div id="root">'* ]]
[[ $html == *'<title>plinth</title>'* ]]
headers=$(curl -fsSI "$url/")
[[ ${headers,,} == *'cache-control: no-cache'* && ${headers,,} == *'x-content-type-options: nosniff'* ]]
asset=$(printf '%s' "$html" | sed -n 's/.*src="\(\/assets\/[^" ]*\)".*/\1/p' | cut -d '"' -f1)
[[ -n $asset ]]
headers=$(curl -fsSI "$url$asset")
[[ ${headers,,} == *'immutable'* ]]
curl -fsS "$url/a-client-side-route" >/dev/null
[[ $(curl -s -o /dev/null -w '%{http_code}' -X POST "$url/") == 405 ]]
[[ $(docker exec "$name" id -u) != 0 ]]
docker stop -t 10 "$name" >/dev/null
echo 'PASS: healthy non-root Nginx, HTML/assets, cache/security headers, SPA route, rejected POST, graceful stop'
